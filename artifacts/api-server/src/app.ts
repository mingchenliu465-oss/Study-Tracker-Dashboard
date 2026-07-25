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

export default app;
