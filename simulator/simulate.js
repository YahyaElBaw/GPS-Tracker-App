/**
 * Live GPS Telemetry Simulator
 * Simulates real vehicles from your RentCarApp database traveling along realistic routes.
 */

const API_URL = process.env.API_URL || 'http://localhost:4000/positions';
const DEVICE_TOKEN = process.env.DEVICE_TOKEN || '';

// 8 real cars from your RentCarApp database
const vehicles = [
  {
    deviceId: '260 TN 4987',
    plate: '260 TN 4987',
    model: 'Mahindra XUV 3XO',
    lat: 33.5950,
    lng: -7.6620,
    speed: 48,
    heading: 45,
    ignition: true,
    stepIndex: 0,
    route: [
      { dLat: 0.0004, dLng: 0.0004, speed: 45 },
      { dLat: 0.0003, dLng: 0.0005, speed: 52 },
      { dLat: 0.0001, dLng: 0.0006, speed: 50 },
      { dLat: -0.0003, dLng: 0.0004, speed: 42 },
      { dLat: -0.0005, dLng: -0.0002, speed: 38 },
      { dLat: -0.0004, dLng: -0.0005, speed: 44 },
      { dLat: 0.0002, dLng: -0.0006, speed: 49 },
      { dLat: 0.0004, dLng: -0.0003, speed: 46 },
    ],
  },
  {
    deviceId: '262 TN 5272',
    plate: '262 TN 5272',
    model: 'Mahindra XUV 3XO',
    lat: 33.5850,
    lng: -7.6320,
    speed: 35,
    heading: 120,
    ignition: true,
    stepIndex: 2,
    route: [
      { dLat: -0.0004, dLng: 0.0003, speed: 35 },
      { dLat: -0.0005, dLng: 0.0001, speed: 40 },
      { dLat: -0.0003, dLng: -0.0004, speed: 30 },
      { dLat: 0.0001, dLng: -0.0005, speed: 25 },
      { dLat: 0.0004, dLng: -0.0002, speed: 38 },
      { dLat: 0.0005, dLng: 0.0002, speed: 42 },
    ],
  },
  {
    deviceId: '262 TN 5273',
    plate: '262 TN 5273',
    model: 'Mahindra XUV 3XO',
    lat: 33.6060,
    lng: -7.6325,
    speed: 55,
    heading: 90,
    ignition: true,
    stepIndex: 4,
    route: [
      { dLat: 0.0002, dLng: 0.0006, speed: 58 },
      { dLat: -0.0001, dLng: 0.0007, speed: 62 },
      { dLat: -0.0004, dLng: 0.0003, speed: 50 },
      { dLat: -0.0004, dLng: -0.0004, speed: 45 },
      { dLat: 0.0001, dLng: -0.0007, speed: 54 },
      { dLat: 0.0004, dLng: -0.0003, speed: 52 },
    ],
  },
  {
    deviceId: '263 TN 4683',
    plate: '263 TN 4683',
    model: 'Hyundai i20',
    lat: 33.5680,
    lng: -7.6350,
    speed: 60,
    heading: 200,
    ignition: true,
    stepIndex: 1,
    route: [
      { dLat: -0.0006, dLng: -0.0002, speed: 65 },
      { dLat: -0.0005, dLng: 0.0003, speed: 58 },
      { dLat: 0.0002, dLng: 0.0006, speed: 60 },
      { dLat: 0.0005, dLng: 0.0002, speed: 64 },
      { dLat: 0.0003, dLng: -0.0005, speed: 55 },
    ],
  },
  {
    deviceId: '264 TN 6746',
    plate: '264 TN 6746',
    model: 'Hyundai I20',
    lat: 33.5780,
    lng: -7.6450,
    speed: 40,
    heading: 10,
    ignition: true,
    stepIndex: 0,
    route: [
      { dLat: 0.0003, dLng: 0.0002, speed: 40 },
      { dLat: 0.0004, dLng: -0.0001, speed: 45 },
      { dLat: 0.0002, dLng: -0.0003, speed: 42 },
      { dLat: -0.0004, dLng: 0.0001, speed: 38 },
    ],
  },
  {
    deviceId: '264 TN 6747',
    plate: '264 TN 6747',
    model: 'Hyundai I20',
    lat: 33.5700,
    lng: -7.6550,
    speed: 0,
    heading: 90,
    ignition: true, // Idle vehicle
    stepIndex: 0,
    route: [
      { dLat: 0.00001, dLng: 0.00001, speed: 0 },
      { dLat: 0.00001, dLng: -0.00001, speed: 0 },
    ],
  },
  {
    deviceId: '265 TN 1738',
    plate: '265 TN 1738',
    model: 'Suzuki Dzire',
    lat: 33.5600,
    lng: -7.6200,
    speed: 50,
    heading: 180,
    ignition: true,
    stepIndex: 0,
    route: [
      { dLat: -0.0005, dLng: 0.0002, speed: 50 },
      { dLat: -0.0003, dLng: 0.0004, speed: 55 },
      { dLat: 0.0004, dLng: -0.0002, speed: 48 },
    ],
  },
  {
    deviceId: '265 TN 1739',
    plate: '265 TN 1739',
    model: 'Suzuki Dzire',
    lat: 33.5800,
    lng: -7.6100,
    speed: 45,
    heading: 270,
    ignition: true,
    stepIndex: 0,
    route: [
      { dLat: 0.0002, dLng: -0.0005, speed: 45 },
      { dLat: -0.0003, dLng: -0.0003, speed: 42 },
      { dLat: 0.0001, dLng: 0.0006, speed: 46 },
    ],
  },
];

function calculateHeading(fromLat, fromLng, toLat, toLng) {
  const dLng = (toLng - fromLng) * (Math.PI / 180);
  const lat1 = fromLat * (Math.PI / 180);
  const lat2 = toLat * (Math.PI / 180);

  const y = Math.sin(dLng) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  let brng = Math.atan2(y, x) * (180 / Math.PI);
  return (brng + 360) % 360;
}

async function sendPosition(car) {
  const currentStep = car.route[car.stepIndex];
  const oldLat = car.lat;
  const oldLng = car.lng;

  // Advance coordinates
  car.lat += currentStep.dLat;
  car.lng += currentStep.dLng;
  car.speed = currentStep.speed;
  car.heading = Math.round(calculateHeading(oldLat, oldLng, car.lat, car.lng));

  // Advance route index
  car.stepIndex = (car.stepIndex + 1) % car.route.length;

  const payload = {
    deviceId: car.deviceId,
    lat: parseFloat(car.lat.toFixed(6)),
    lng: parseFloat(car.lng.toFixed(6)),
    speed: car.speed,
    heading: car.heading,
    ignition: car.ignition,
    timestamp: new Date().toISOString(),
  };

  try {
    const res = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-device-token': DEVICE_TOKEN,
      },
      body: JSON.stringify(payload),
    });

    if (res.ok) {
      const data = await res.json();
      console.log(
        `📡 [${new Date().toLocaleTimeString()}] ${car.plate} (${car.model}): ` +
        `${car.speed > 2 ? '🟢 MOVING' : '🟡 IDLE'} | ${car.speed} km/h | ${car.heading}° | ` +
        `(${payload.lat}, ${payload.lng})`
      );
    } else {
      const errText = await res.text();
      console.warn(`⚠️ [${car.plate}] HTTP ${res.status}: ${errText}`);
    }
  } catch (err) {
    console.error(`❌ [${car.plate}] Connection error: ${err.message}`);
  }
}

async function tick() {
  for (const car of vehicles) {
    await sendPosition(car);
  }
}

console.log('====================================================');
console.log('🚗 AutoTrack Live - Real Rental Cars Simulator');
console.log(`Target API: ${API_URL}`);
console.log(`Sending updates for all 8 rental cars every 3 seconds...`);
console.log('Press Ctrl+C to stop the simulator');
console.log('====================================================\n');

// Run immediately then every 3 seconds
tick();
setInterval(tick, 3000);
