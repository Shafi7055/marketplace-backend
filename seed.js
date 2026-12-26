import "dotenv/config";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import User from "./src/models/User.js";
import Store from "./src/models/Store.js";
import Product from "./src/models/Product.js";
import Order from "./src/models/Order.js";

export async function seedDatabase() {
  await Promise.all([
    User.deleteMany({}),
    Store.deleteMany({}),
    Product.deleteMany({}),
    Order.deleteMany({})
  ]);

  const demoPassword = await bcrypt.hash("asdASD", 12);
  const [admin, manager, customer] = await User.create([
    { name: "GreenBasket Admin", email: "admin@a.com", password: demoPassword, role: "admin" },
    { name: "Store Manager", email: "store@s.com", password: demoPassword, role: "manager" },
    { name: "Demo Customer", email: "customer@c.com", password: demoPassword, role: "customer" }
  ]);

  const store = await Store.create({
    name: "Fresh Valley Market",
    address: "Gulshan-2, Dhaka",
    manager: manager._id
  });

  const productData = [
    ["Farm Fresh Eggs", "Eggs", "12 pcs", 240, 210, 48, "https://images.unsplash.com/photo-1582722872445-44dc5f7e3c8f"],
    ["Premium Miniket Rice", "Rice", "5 kg", 720, 680, 30, "https://images.unsplash.com/photo-1586201375761-83865001e31c"],
    ["Red Tomatoes", "Vegetables", "1 kg", 90, 75, 18, "https://images.unsplash.com/photo-1546094096-0df4bcaaa337"],
    ["Fresh Bananas", "Fruits", "12 pcs", 140, 120, 35, "https://images.unsplash.com/photo-1603833665858-e61d17a86224"],
    ["Whole Milk", "Dairy", "1 litre", 110, 95, 22, "https://images.unsplash.com/photo-1550583724-b2692b85b150"],
    ["Brown Bread", "Bakery", "1 loaf", 130, 110, 6, "https://images.unsplash.com/photo-1509440159596-0249088772ff"],
    ["Green Broccoli", "Vegetables", "500 g", 120, 99, 4, "https://images.unsplash.com/photo-1459411621453-7b03977f4bfc"],
    ["Organic Honey", "Pantry", "500 g", 550, 480, 0, "https://images.unsplash.com/photo-1587049352846-4a222e784d38"],
    ["Greek Yogurt", "Dairy", "400 g", 260, 230, 15, "https://images.unsplash.com/photo-1488477181946-6428a0291777"],
    ["Fresh Oranges", "Fruits", "1 kg", 290, 250, 24, "https://images.unsplash.com/photo-1547514701-42782101795e"],
    ["Extra Virgin Olive Oil", "Pantry", "500 ml", 980, 890, 14, "https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5"],
    ["Crispy Croissants", "Bakery", "4 pcs", 220, null, 12, "https://images.unsplash.com/photo-1555507036-ab1f4038808a"],
    ["Baby Spinach", "Vegetables", "250 g", 80, 65, 20, "https://images.unsplash.com/photo-1576045057995-568f588f82fb"],
    ["Red Apples", "Fruits", "1 kg", 320, 280, 3, "https://images.unsplash.com/photo-1560806887-1e4cd0b6cbd6"]
  ];

  const products = await Product.insertMany(
    productData.map(([name, category, unit, price, discountedPrice, stock, image]) => ({
      name,
      category,
      unit,
      price,
      discountedPrice: discountedPrice || undefined,
      stock,
      image,
      description: `Fresh, quality-checked ${name} sourced directly from trusted ${category.toLowerCase()} partners.`,
      store: store._id
    }))
  );

  await Order.create([
    {
      orderNumber: "GB-100201",
      customer: customer._id,
      store: store._id,
      items: [
        { product: products[0]._id, name: products[0].name, price: 210, regularPrice: 240, unit: "12 pcs", quantity: 2 },
        { product: products[4]._id, name: products[4].name, price: 95, regularPrice: 110, unit: "1 litre", quantity: 2 }
      ],
      address: { name: "Demo Customer", phone: "01700000000", address: "House 12, Road 5", city: "Dhaka", postalCode: "1212" },
      subtotal: 610,
      discount: 90,
      deliveryCharge: 60,
      total: 670,
      paymentMethod: "stripe",
      paymentStatus: "Paid",
      paidAt: new Date(Date.now() - 86400000 * 2),
      status: "Delivered",
      transactionId: "pi_demo_100201",
      createdAt: new Date(Date.now() - 86400000 * 2)
    },
    {
      orderNumber: "GB-100202",
      customer: customer._id,
      store: store._id,
      items: [
        { product: products[1]._id, name: products[1].name, price: 680, regularPrice: 720, unit: "5 kg", quantity: 1 },
        { product: products[2]._id, name: products[2].name, price: 75, regularPrice: 90, unit: "1 kg", quantity: 2 }
      ],
      address: { name: "Demo Customer", phone: "01700000000", address: "House 12, Road 5", city: "Dhaka", postalCode: "1212" },
      subtotal: 830,
      discount: 70,
      deliveryCharge: 60,
      total: 890,
      paymentMethod: "cod",
      paymentStatus: "Unpaid",
      status: "Pending",
      createdAt: new Date(Date.now() - 3600000 * 5)
    }
  ]);

  return {
    admin: admin.email,
    manager: manager.email,
    customer: customer.email,
    store: store.name,
    products: products.length
  };
}

if (process.argv[1]?.endsWith("seed.js")) {
  await mongoose.connect(process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/greenbasket");
  console.log(await seedDatabase());
  await mongoose.disconnect();
}
