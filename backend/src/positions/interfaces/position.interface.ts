export interface CarPosition {
  carId: string;
  lat: number;
  lng: number;
  speed: number;
  heading: number;
  ignition: boolean;
  timestamp: string;
  receivedAt: string;
  provider?: string;
  imei?: string;
}

export type CarStatus = 'moving' | 'idle' | 'offline';
