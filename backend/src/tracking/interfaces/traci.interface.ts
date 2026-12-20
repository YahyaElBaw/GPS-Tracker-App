export interface TraciVehicle {
  idDevice: number;
  matricule: string | null;
  markBoitier?: string | null;
}

export interface TraciRealTimeRecord {
  idDevice: number;
  recordTime: number;
  coordinate?: {
    lat?: number;
    lng?: number;
  };
  speed?: number;
  heading?: number;
  rotationAngle?: number;
  validity?: boolean;
}

