import express, { type Express } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import pinoHttp from "pino-http";
import router from "./routes";
import gradesRouter from "./routes/grades";
import authRouter from "./routes/auth";
import { loadUser } from "./middlewares/auth";
import { logger } from "./lib/logger";

if (!process.env.SESSION_SECRET) {
  throw new Error("SESSION_SECRET must be set");
}

const app: Express = express();

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return { id: req.id, method: req.method, url: req.url?.split("?")[0] };
      },
      res(res) {
        return { statusCode: res.statusCode };
      },
    },
  }),
);

app.use(cors({ credentials: true }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser(process.env.SESSION_SECRET));

// Attach currentUser to every request
app.use(loadUser);

// Auth routes (public — no requireAuth here)
app.use("/api/auth", authRouter);

// Protected app routes
app.use("/api", router);
app.use("/grades-api", gradesRouter);

// Serve the built frontend (study-planner) on the same origin in production.
// The frontend calls relative /api URLs and auth relies on same-origin
// cookies, so the API server also hosts the static site when its build
// output is present (e.g. on Render). Locally the Vite dev server is used.
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const frontendDist = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../study-planner/dist/public",
);
if (fs.existsSync(frontendDist)) {
  app.use(express.static(frontendDist));
  app.use((req, res, next) => {
    if (
      req.method === "GET" &&
      !req.path.startsWith("/api") &&
      !req.path.startsWith("/grades-api")
    ) {
      res.sendFile(path.join(frontendDist, "index.html"));
    } else {
      next();
    }
  });
}

export default app;
