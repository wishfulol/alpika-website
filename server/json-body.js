import express from "express";

const parse = express.json({ limit: "8kb" });

/** @type {import("express").RequestHandler} */
export function readJsonBody(request, response, next) {
  return parse(request, response, (error) => {
    if (!error) next();
    else if (error.status === 413) {
      response.status(413).json({ message: "Данные формы превышают допустимый размер." });
    } else {
      response.status(400).json({ message: "Не удалось прочитать данные формы." });
    }
  });
}
