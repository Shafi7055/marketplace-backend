import Order from "../../models/Order.js";

export const paymentsRepository = {
  findOrderById: id => Order.findById(id),
  findOrderByIdAndCustomer: (id, customerId) => Order.findOne({ _id: id, customer: customerId }),
  saveOrder: order => order.save()
};
