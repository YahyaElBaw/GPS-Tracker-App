const path = require('node:path');
const fs = require('node:fs');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const mongoose = require('mongoose');

async function run() {
  const uri = process.env.GPS_MONGODB_URI || process.env.MONGODB_URI;
  if (!uri) {
    console.error('Missing GPS_MONGODB_URI or MONGODB_URI in backend/.env');
    process.exit(1);
  }

  const seedPath = path.resolve(__dirname, '../src/rental-api/fleet-seed.json');
  const cars = JSON.parse(fs.readFileSync(seedPath, 'utf8'));

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
  const col = mongoose.connection.db.collection('gps_cars');
  const now = new Date();

  const ops = cars.map((car) => ({
    updateOne: {
      filter: { rentalCarId: car.rentalCarId },
      update: {
        $set: {
          rentalCarId: car.rentalCarId,
          plate: car.plate,
          brand: car.brand,
          model: car.model,
          year: car.year,
          color: car.color,
          trackerId: car.trackerId,
          gpsImei: car.gpsImei,
          gpsProvider: car.gpsProvider,
          statusRental: car.statusRental,
          disabled: Boolean(car.disabled),
          mileage: Number(car.mileage) || 0,
          currentRenterUserId: car.currentRenterUserId || null,
          syncedAt: now,
        },
      },
      upsert: true,
    },
  }));

  const res = await col.bulkWrite(ops, { ordered: false });
  console.log(`Seeded ${cars.length} cars into gps_cars (upserted: ${res.upsertedCount}, modified: ${res.modifiedCount})`);
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error('Seed failed:', err.message);
  process.exit(1);
});
