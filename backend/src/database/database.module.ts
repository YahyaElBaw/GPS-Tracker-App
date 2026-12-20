import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { GpsCarEntity, GpsCarSchema } from './schemas/gps-car.schema';
import { GpsPositionEntity, GpsPositionSchema } from './schemas/gps-position.schema';
import { GpsUserEntity, GpsUserSchema } from './schemas/gps-user.schema';

export const GPS_DB_CONNECTION = 'gps';

@Global()
@Module({
  imports: [
    MongooseModule.forRootAsync({
      connectionName: GPS_DB_CONNECTION,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const gpsUri =
          config.get<string>('GPS_MONGODB_URI') ||
          config.get<string>('MONGODB_URI') ||
          'mongodb://127.0.0.1:27017/gps_tracker';
        return {
          uri: gpsUri,
          serverSelectionTimeoutMS: 5000,
          connectTimeoutMS: 5000,
          maxPoolSize: 5,
          minPoolSize: 1,
          maxIdleTimeMS: 30000,
          retryAttempts: 1,
          retryDelay: 1000,
          lazyConnection: true,
          bufferCommands: false,
          connectionFactory: (connection: any) => {
            connection.on('error', (err: any) => {
              console.error(`[GpsDB] Connection error: ${err.message}`);
            });
            return connection;
          },
        };
      },
    }),
    MongooseModule.forFeature(
      [
        { name: GpsCarEntity.name, schema: GpsCarSchema },
        { name: GpsPositionEntity.name, schema: GpsPositionSchema },
        { name: GpsUserEntity.name, schema: GpsUserSchema },
      ],
      GPS_DB_CONNECTION,
    ),
  ],
  exports: [MongooseModule],
})
export class DatabaseModule {}
