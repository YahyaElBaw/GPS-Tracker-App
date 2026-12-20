import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import * as bcrypt from 'bcryptjs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../common/roles.decorator';
import { Role } from '../common/roles.enum';
import { GPS_DB_CONNECTION } from '../database/database.module';
import { GpsCarDocument, GpsCarEntity } from '../database/schemas/gps-car.schema';
import { GpsUserDocument, GpsUserEntity } from '../database/schemas/gps-user.schema';
import { RentalApiClient } from '../rental-api/rental-api.client';
import { TrackingService } from '../tracking/tracking.service';

@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
export class AdminController {
  constructor(
    @InjectModel(GpsCarEntity.name, GPS_DB_CONNECTION)
    private readonly gpsCarModel: Model<GpsCarDocument>,
    @InjectModel(GpsUserEntity.name, GPS_DB_CONNECTION)
    private readonly gpsUserModel: Model<GpsUserDocument>,
    private readonly rentalApiClient: RentalApiClient,
    private readonly trackingService: TrackingService,
  ) {}

  private carIdFilter(id: string) {
    return Types.ObjectId.isValid(id)
      ? { $or: [{ rentalCarId: id }, { _id: new Types.ObjectId(id) }] }
      : { rentalCarId: id };
  }

  private async ensureDbReady(): Promise<boolean> {
    try {
      await Promise.race([
        this.gpsCarModel.db.asPromise(),
        new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 3000)),
      ]);
      return true;
    } catch {
      return false;
    }
  }

  // ==================== CARS MANAGEMENT ====================

  @Get('cars')
  async listCars() {
    if (await this.ensureDbReady()) {
      const docs = await this.gpsCarModel.find().sort({ plate: 1 }).lean().exec();
      if (docs.length > 0) {
        return docs.map((d) => ({
          id: d.rentalCarId || String(d._id),
          plate: d.plate,
          brand: d.brand,
          model: d.model,
          year: d.year ?? 2026,
          color: d.color || '#ffffff',
          gpsImei: d.gpsImei || '',
          gpsProvider: d.gpsProvider || '',
          trackerId: d.trackerId || d.gpsImei || d.plate,
          statusRental: d.statusRental || 'available',
          disabled: Boolean(d.disabled),
        }));
      }
    }
    return this.rentalApiClient.getCars();
  }

  @Post('cars')
  async createCar(@Body() body: any) {
    const plate = String(body?.plate || '').trim();
    const brand = String(body?.brand || '').trim();
    const model = String(body?.model || '').trim();
    if (!plate || !brand || !model) {
      throw new BadRequestException('Plaque, marque et modèle sont requis');
    }

    const id = new Types.ObjectId().toHexString();
    const gpsImei = String(body?.gpsImei || '').trim();
    const doc = await this.gpsCarModel.create({
      rentalCarId: id,
      plate,
      brand,
      model,
      year: Number(body?.year) || 2026,
      color: String(body?.color || '#ffffff').trim(),
      gpsImei,
      gpsProvider: String(body?.gpsProvider || '').trim().toLowerCase(),
      trackerId: gpsImei || plate,
      statusRental: String(body?.statusRental || 'available'),
      disabled: Boolean(body?.disabled),
      syncedAt: new Date(),
    } as any);

    await this.rentalApiClient.refreshCache();
    return {
      id: (doc as any).rentalCarId,
      plate: (doc as any).plate,
      brand: (doc as any).brand,
      model: (doc as any).model,
      year: (doc as any).year,
      color: (doc as any).color,
      gpsImei: (doc as any).gpsImei,
      gpsProvider: (doc as any).gpsProvider,
      statusRental: (doc as any).statusRental,
      disabled: (doc as any).disabled,
    };
  }

  @Patch('cars/:id')
  async updateCar(@Param('id') id: string, @Body() body: any) {
    const update: Record<string, any> = { syncedAt: new Date() };
    if (body.plate !== undefined) update.plate = String(body.plate).trim();
    if (body.brand !== undefined) update.brand = String(body.brand).trim();
    if (body.model !== undefined) update.model = String(body.model).trim();
    if (body.year !== undefined) update.year = Number(body.year) || 2026;
    if (body.color !== undefined) update.color = String(body.color).trim();
    if (body.gpsImei !== undefined) {
      update.gpsImei = String(body.gpsImei).trim();
      update.trackerId = update.gpsImei || update.plate;
    }
    if (body.gpsProvider !== undefined) {
      update.gpsProvider = String(body.gpsProvider).trim().toLowerCase();
    }
    if (body.statusRental !== undefined) update.statusRental = String(body.statusRental);
    if (body.disabled !== undefined) update.disabled = Boolean(body.disabled);

    const updated = await this.gpsCarModel
      .findOneAndUpdate(this.carIdFilter(id), { $set: update }, { new: true })
      .lean()
      .exec();

    if (!updated) {
      throw new NotFoundException(`Véhicule "${id}" introuvable`);
    }

    await this.rentalApiClient.refreshCache();
    return {
      id: updated.rentalCarId,
      plate: updated.plate,
      brand: updated.brand,
      model: updated.model,
      year: updated.year,
      color: updated.color,
      gpsImei: updated.gpsImei,
      gpsProvider: updated.gpsProvider,
      statusRental: updated.statusRental,
      disabled: updated.disabled,
    };
  }

  @Delete('cars/:id')
  async deleteCar(@Param('id') id: string) {
    const res = await this.gpsCarModel.deleteOne(this.carIdFilter(id)).exec();
    if (res.deletedCount === 0) {
      throw new NotFoundException(`Véhicule "${id}" introuvable`);
    }
    await this.rentalApiClient.refreshCache();
    return { deleted: true, id };
  }

  // ==================== USERS MANAGEMENT ====================

  @Get('users')
  async listUsers() {
    if (!(await this.ensureDbReady())) {
      return [];
    }
    const docs = await this.gpsUserModel
      .find()
      .select('-passwordHash')
      .sort({ createdAt: -1 })
      .lean()
      .exec();
    return docs.map((u) => ({
      id: String(u._id),
      email: u.email,
      fullName: u.fullName,
      role: u.role,
      assignedCarIds: u.assignedCarIds || [],
      activeRentedCarId: u.activeRentedCarId,
    }));
  }

  @Post('users')
  async createUser(@Body() body: any) {
    const email = String(body?.email || '').trim().toLowerCase();
    const fullName = String(body?.fullName || '').trim();
    const password = String(body?.password || '');
    const rawRole = String(body?.role || 'agent').toLowerCase();
    const role = rawRole === 'admin' ? Role.ADMIN : Role.AGENT;

    if (!email || !fullName || password.length < 4) {
      throw new BadRequestException('Email, nom et mot de passe (min 4 caractères) requis');
    }

    const exists = await this.gpsUserModel.findOne({ email }).lean().exec();
    if (exists) {
      throw new BadRequestException('Cet email existe déjà');
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const created = await this.gpsUserModel.create({
      email,
      fullName,
      passwordHash,
      role,
      assignedCarIds: Array.isArray(body?.assignedCarIds) ? body.assignedCarIds : [],
      activeRentedCarId: body?.activeRentedCarId || undefined,
    });

    return {
      id: String(created._id),
      email: created.email,
      fullName: created.fullName,
      role: created.role,
      assignedCarIds: created.assignedCarIds,
      activeRentedCarId: created.activeRentedCarId,
    };
  }

  @Patch('users/:id')
  async updateUser(@Param('id') id: string, @Body() body: any) {
    const update: Record<string, any> = {};
    if (body.fullName !== undefined) update.fullName = String(body.fullName).trim();
    if (body.email !== undefined) update.email = String(body.email).trim().toLowerCase();
    if (body.role !== undefined) {
      const rawRole = String(body.role).toLowerCase();
      update.role = rawRole === 'admin' ? Role.ADMIN : Role.AGENT;
    }
    if (body.password && String(body.password).length >= 4) {
      update.passwordHash = await bcrypt.hash(String(body.password), 10);
    }

    const updated = await this.gpsUserModel
      .findByIdAndUpdate(id, { $set: update }, { new: true })
      .select('-passwordHash')
      .lean()
      .exec();

    if (!updated) {
      throw new NotFoundException(`Utilisateur "${id}" introuvable`);
    }

    return {
      id: String(updated._id),
      email: updated.email,
      fullName: updated.fullName,
      role: updated.role,
      assignedCarIds: updated.assignedCarIds || [],
      activeRentedCarId: updated.activeRentedCarId,
    };
  }

  @Delete('users/:id')
  async deleteUser(@Param('id') id: string) {
    const res = await this.gpsUserModel.deleteOne({ _id: id }).exec();
    if (res.deletedCount === 0) {
      throw new NotFoundException(`Utilisateur "${id}" introuvable`);
    }
    return { deleted: true, id };
  }

  // ==================== GPS POLLERS STATUS ====================

  @Get('status')
  getSystemStatus() {
    return this.trackingService.getStatus();
  }

  @Post('poll-now')
  async pollNow() {
    await this.trackingService.pollAll();
    return this.trackingService.getStatus();
  }

  // ==================== APP UPDATES (GITHUB RELEASES) ====================

  private getCurrentVersion(): string {
    try {
      const pkg = JSON.parse(
        readFileSync(resolve(process.cwd(), 'package.json'), 'utf8'),
      );
      return String(pkg.version || '1.0.0').replace(/^v/, '');
    } catch {
      return '1.0.0';
    }
  }

  private compareSemver(a: string, b: string): number {
    const pa = a.replace(/^v/, '').split('.').map((n) => parseInt(n, 10) || 0);
    const pb = b.replace(/^v/, '').split('.').map((n) => parseInt(n, 10) || 0);
    for (let i = 0; i < 3; i++) {
      if ((pa[i] || 0) > (pb[i] || 0)) return 1;
      if ((pa[i] || 0) < (pb[i] || 0)) return -1;
    }
    return 0;
  }

  @Get('updates')
  @Roles(Role.ADMIN, Role.AGENT, Role.CUSTOMER)
  async checkUpdates() {
    const repo = process.env.GITHUB_REPO || 'YahyaElBaw/GPS-Tracker-App';
    const currentVersion = this.getCurrentVersion();
    const repoUrl = `https://github.com/${repo}`;

    try {
      const res = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, {
        headers: { 'User-Agent': 'AutoTrack-Updater', Accept: 'application/vnd.github+json' },
        signal: AbortSignal.timeout(6000),
      });

      if (res.ok) {
        const data = (await res.json()) as any;
        const latestVersion = String(data.tag_name || currentVersion).replace(/^v/, '');
        const exeAsset = Array.isArray(data.assets)
          ? data.assets.find((a: any) => String(a.name || '').toLowerCase().endsWith('.exe'))
          : null;
        return {
          currentVersion,
          latestVersion,
          updateAvailable: this.compareSemver(latestVersion, currentVersion) > 0,
          releaseUrl: data.html_url || `${repoUrl}/releases`,
          downloadUrl: exeAsset?.browser_download_url || data.html_url || `${repoUrl}/releases`,
          releaseNotes: data.body || '',
          publishedAt: data.published_at || null,
          repoUrl,
        };
      }
    } catch {
      // fall through to default response
    }

    return {
      currentVersion,
      latestVersion: currentVersion,
      updateAvailable: false,
      releaseUrl: `${repoUrl}/releases`,
      downloadUrl: `${repoUrl}/releases`,
      releaseNotes: '',
      publishedAt: null,
      repoUrl,
    };
  }

  @Post('update-now')
  @Roles(Role.ADMIN, Role.AGENT, Role.CUSTOMER)
  async updateNow() {
    const deployHook = process.env.RENDER_DEPLOY_HOOK_URL;
    if (deployHook) {
      const res = await fetch(deployHook, {
        method: 'POST',
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) {
        throw new BadRequestException(`Render deploy hook failed (${res.status})`);
      }
      return {
        status: 'deploy-triggered',
        message: 'Déploiement Render déclenché depuis la dernière release GitHub.',
      };
    }

    const execFileAsync = promisify(execFile);
    try {
      const rootDir = resolve(process.cwd(), '..');
      const { stdout } = await execFileAsync('git', ['pull', '--ff-only'], {
        cwd: rootDir,
        timeout: 15000,
      });
      return {
        status: 'pulled',
        message: stdout.trim() || 'Dépôt mis à jour.',
      };
    } catch (err: any) {
      throw new BadRequestException(
        `Mise à jour automatique indisponible (${err.message}). Configurez RENDER_DEPLOY_HOOK_URL ou exécutez git pull.`,
      );
    }
  }
}
