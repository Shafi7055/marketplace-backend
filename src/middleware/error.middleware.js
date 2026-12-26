export function notFoundHandler(_req, res) {
  res.status(404).json({ message: "API route not found" });
}

export function errorHandler(err, _req, res, _next) {
  res.status(err.status || 500).json({ message: err.message || "Server error" });
}
