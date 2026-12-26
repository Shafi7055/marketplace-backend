import mongoose from "mongoose";

const productSchema = new mongoose.Schema({
  name: { type: String, required: true },
  description: String,
  image: String,
  category: { type: String, required: true },
  unit: { type: String, default: "piece" },
  price: { type: Number, required: true },
  discountedPrice: Number,
  stock: { type: Number, default: 0 },
  store: { type: mongoose.Schema.Types.ObjectId, ref: "Store", required: true }
}, { timestamps: true });

export default mongoose.model("Product", productSchema);
