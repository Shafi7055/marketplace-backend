import { asyncHandler } from "../../utils/asyncHandler.js";
import { productsService } from "./products.service.js";

export const productsController = {
  list: asyncHandler(async (req, res) => {
    res.set("Cache-Control", "no-store");
    res.json(await productsService.list(req.query));
  }),

  getManagerProducts: asyncHandler(async (req, res) => {
    res.json(await productsService.getManagerProducts(req.user._id));
  }),

  getById: asyncHandler(async (req, res) => {
    res.json(await productsService.getById(req.params.id));
  }),

  create: asyncHandler(async (req, res) => {
    res.status(201).json(await productsService.create(req.user, req.body));
  }),

  update: asyncHandler(async (req, res) => {
    res.json(await productsService.update(req.user, req.params.id, req.body));
  }),

  remove: asyncHandler(async (req, res) => {
    res.json(await productsService.remove(req.user, req.params.id));
  })
};
