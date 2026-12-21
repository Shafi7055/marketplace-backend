import "dotenv/config";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import User from "./models/User.js";
import Store from "./models/Store.js";
import Product from "./models/Product.js";

export async function seedDatabase() {
  await Promise.all([User.deleteMany({}), Store.deleteMany({}), Product.deleteMany({})]);
  const [admin, manager, customer] = await User.create([
    { name: "GreenBasket Admin", email: "admin@greenbasket.com", password: await bcrypt.hash("Admin123", 12), role: "admin" },
    { name: "Store Manager", email: "manager@greenbasket.com", password: await bcrypt.hash("Manager123", 12), role: "manager" },
    { name: "Demo Customer", email: "customer@greenbasket.com", password: await bcrypt.hash("Customer123", 12), role: "customer" }
  ]);
  const store = await Store.create({ name: "Fresh Valley Market", address: "Dhaka", manager: manager._id });
  const products = [
    ["Farm Fresh Eggs","Eggs","12 pcs",240,210,48,"https://images.unsplash.com/photo-1582722872445-44dc5f7e3c8f"],
    ["Premium Rice","Rice","5 kg",720,680,30,"https://images.unsplash.com/photo-1586201375761-83865001e31c"],
    ["Red Tomatoes","Vegetables","1 kg",90,75,18,"https://images.unsplash.com/photo-1546094096-0df4bcaaa337"],
    ["Fresh Bananas","Fruits","12 pcs",140,120,35,"https://images.unsplash.com/photo-1603833665858-e61d17a86224"],
    ["Whole Milk","Dairy","1 litre",110,95,22,"https://images.unsplash.com/photo-1550583724-b2692b85b150"],
    ["Brown Bread","Bakery","1 loaf",130,110,10,"https://images.unsplash.com/photo-1509440159596-0249088772ff"]
  ];
  await Product.insertMany(products.map(([name,category,unit,price,discountedPrice,stock,image]) => ({ name, category, unit, price, discountedPrice, stock, image, description: `Fresh ${name} from our quality partners.`, store: store._id })));
  return { admin: admin.email, manager: manager.email, customer: customer.email, store: store.name };
}

if (process.argv[1]?.endsWith("seed.js")) {
  await mongoose.connect(process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/greenbasket");
  console.log(await seedDatabase());
  await mongoose.disconnect();
}
