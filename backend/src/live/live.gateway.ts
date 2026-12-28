import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  ConnectedSocket,
  MessageBody,
} from '@nestjs/websockets';
import { Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import { JwtService } from '@nestjs/jwt';
import { PositionsService } from '../positions/positions.service';
import { RentalApiClient } from '../rental-api/rental-api.client';
import { Role } from '../common/roles.enum';
import { CarPosition, CarStatus } from '../positions/interfaces/position.interface';

@WebSocketGateway({
  namespace: '/live',
  cors: {
    origin: '*',
    credentials: true,
  },
})
export class LiveGateway implements OnGatewayConnection, OnGatewayDisconnect, OnModuleInit, OnModuleDestroy {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(LiveGateway.name);
  private sweepInterval: NodeJS.Timeout | null = null;
  // Track last known status to detect offline transitions
  private readonly carLastKnownStatus = new Map<string, CarStatus>();
  private connectedClients = 0;
  private readonly firstClientListeners: Array<() => void> = [];

  hasConnectedClients(): boolean {
    return this.connectedClients > 0;
  }

  onFirstClientConnect(listener: () => void): void {
    this.firstClientListeners.push(listener);
  }

  constructor(
    private readonly jwtService: JwtService,
    private readonly positionsService: PositionsService,
    private readonly rentalApiClient: RentalApiClient,
  ) {}

  onModuleInit() {
    // Run offline sweep check every 30 seconds
    this.sweepInterval = setInterval(() => {
      this.checkOfflineCars();
    }, 30000);
  }

  onModuleDestroy() {
    if (this.sweepInterval) {
      clearInterval(this.sweepInterval);
    }
  }

  async handleConnection(client: Socket) {
    try {
      // 1. Authenticate JWT from handshake auth token or query
      const token =
        client.handshake.auth?.token?.replace(/^Bearer\s+/i, '') ||
        (client.handshake.query?.token as string)?.replace(/^Bearer\s+/i, '') ||
        client.handshake.headers?.authorization?.replace(/^Bearer\s+/i, '');

      if (!token) {
        this.logger.warn(`Socket connection rejected: No token provided (${client.id})`);
        client.disconnect();
        return;
      }

      const decoded: any = await this.jwtService.verifyAsync(token);
      client.data.user = decoded;
      client.data.authenticated = true;

      const wasIdle = this.connectedClients === 0;
      this.connectedClients += 1;
      if (wasIdle) {
        for (const listener of this.firstClientListeners) {
          try {
            listener();
          } catch {
            // ignore listener errors
          }
        }
      }

      const role = decoded.role as Role;
      const userId = decoded.sub || decoded.id || decoded.email;
      const assignedCarIds: string[] = decoded.assignedCarIds || [];
      const activeRentedCarId: string | undefined = decoded.activeRentedCarId;

      if (userId) {
        await client.join(`user:${userId}`);
      }

      this.logger.log(`Socket client connected: ${client.id} (user: ${decoded.email}, role: ${role})`);

      // 2. Join authorized rooms based on role
      const allCars = await this.rentalApiClient.getCars();
      const disabledCarIds = new Set(allCars.filter((c) => c.disabled).map((c) => c.id));
      const authorizedCarIds: string[] = [];

      if (role === Role.ADMIN) {
        await client.join('fleet');
        for (const car of allCars) {
          authorizedCarIds.push(car.id);
          await client.join(`car:${car.id}`);
        }
      } else if (role === Role.AGENT) {
        for (const carId of assignedCarIds) {
          authorizedCarIds.push(carId);
          await client.join(`car:${carId}`);
        }
      } else if (role === Role.CUSTOMER) {
        if (activeRentedCarId) {
          authorizedCarIds.push(activeRentedCarId);
          await client.join(`car:${activeRentedCarId}`);
        }
      }

      // 3. Send initial snapshot of current positions & status for their authorized cars
      const allPositions = await this.positionsService.getAllPositions();
      const snapshot: Array<{ carId: string; position: CarPosition | null; status: CarStatus }> = [];

      for (const carId of authorizedCarIds) {
        if (disabledCarIds.has(carId)) {
          snapshot.push({
            carId,
            position: null,
            status: 'offline',
          });
          continue;
        }
        const pos = allPositions.get(carId) || null;
        const status = this.positionsService.computeStatus(pos);
        snapshot.push({
          carId,
          position: pos,
          status,
        });
      }

      client.emit('snapshot', snapshot);
    } catch (err: any) {
      this.logger.warn(`Socket connection error for ${client.id}: ${err.message}`);
      client.disconnect();
    }
  }

  handleDisconnect(client: Socket) {
    if (client.data?.authenticated) {
      this.connectedClients = Math.max(0, this.connectedClients - 1);
    }
    this.logger.log(`Socket client disconnected: ${client.id}`);
  }

  /**
   * Broadcast newly ingested position update to authorized car rooms and admin fleet.
   * Chaining .to() ensures Socket.IO deduplicates admins who are in both rooms.
   */
  broadcastPositionUpdate(position: CarPosition) {
    const status = this.positionsService.computeStatus(position);
    this.carLastKnownStatus.set(position.carId, status);

    if (!this.server || this.connectedClients === 0) {
      return;
    }

    const payload = {
      carId: position.carId,
      position,
      status,
    };

    this.server
      .to(`car:${position.carId}`)
      .to('fleet')
      .emit('position:update', payload);
  }

  /**
   * Periodic 30s check for cars passing the offline threshold
   */
  async checkOfflineCars() {
    if (!this.server || this.connectedClients === 0) {
      return;
    }
    try {
      const allCars = await this.rentalApiClient.getCars();
      const allPositions = await this.positionsService.getAllPositions();

      for (const car of allCars) {
        const pos = allPositions.get(car.id) || null;
        const currentStatus = this.positionsService.computeStatus(pos);
        const previousStatus = this.carLastKnownStatus.get(car.id);

        if (previousStatus && previousStatus !== 'offline' && currentStatus === 'offline') {
          this.logger.log(`Car ${car.id} (${car.plate}) transitioned to OFFLINE`);
          this.carLastKnownStatus.set(car.id, 'offline');

          const offlinePayload = {
            carId: car.id,
            plate: car.plate,
            lastSeen: pos ? pos.timestamp : null,
            status: 'offline' as const,
          };

          this.server
            .to(`car:${car.id}`)
            .to('fleet')
            .emit('car:offline', offlinePayload);
        } else if (!previousStatus) {
          this.carLastKnownStatus.set(car.id, currentStatus);
        }
      }
    } catch (err: any) {
      this.logger.error(`Error during offline cars check: ${err.message}`);
    }
  }

  /**
   * Optional client ping/pong or room request with role enforcement
   */
  @SubscribeMessage('ping')
  handlePing(@ConnectedSocket() client: Socket) {
    return { event: 'pong', data: { timestamp: new Date().toISOString() } };
  }

  /**
   * Broadcast notification dismissal to all other devices of the same user
   */
  @SubscribeMessage('alert:dismiss')
  handleAlertDismiss(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { carId?: string; alertId?: string },
  ) {
    const user = client.data?.user;
    const userId = user?.sub || user?.id || user?.email;
    if (!userId || (!payload?.carId && !payload?.alertId)) return;
    client.to(`user:${userId}`).emit('alert:dismissed', {
      carId: payload.carId,
      alertId: payload.alertId,
    });
  }

  /**
   * Broadcast updated user preferences (theme, lang, carAlerts) to all devices of the user
   */
  emitPreferencesUpdated(userId: string, preferences: Record<string, any>) {
    if (!this.server || !userId) return;
    this.server.to(`user:${userId}`).emit('preferences:updated', preferences);
  }
}
