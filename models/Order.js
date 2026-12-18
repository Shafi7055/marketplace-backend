import mongoose from "mongoose";
const orderSchema = new mongoose.Schema({
  orderNumber: { type: String, unique: true },
  customer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  store: { type: mongoose.Schema.Types.ObjectId, ref: "Store", required: true },
  items: [{ product: { type: mongoose.Schema.Types.ObjectId, ref: "Product" }, name: String, price: Number, quantity: Number }],
  address: { name: String, phone: String, address: String, city: String, postalCode: String },
  total: Number,
  paymentStatus: { type: String, enum: ["Unpaid", "Paid"], default: "Unpaid" },
  status: { type: String, enum: ["Pending", "Processing", "Confirm", "Ready for Delivery", "Out for Delivery", "Delivered", "Cancelled"], default: "Pending" },
  transactionId: String
}, { timestamps: true });
orderSchema.pre("save", function(next) {
  if (!this.orderNumber) this.orderNumber = `GB-${Date.now().toString().slice(-8)}`;
  next();
});
export default mongoose.model("Order", orderSchema);
