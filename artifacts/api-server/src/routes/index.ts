import { Router, type IRouter } from "express";
import { requireSession } from "../lib/auth";
import healthRouter from "./health";
import storageRouter from "./storage";
import usersRouter from "./users";
import criesRouter from "./cries";
import cryTypesRouter from "./cry-types";
import statsRouter from "./stats";
import calmRouter from "./calm";
import groupsRouter from "./groups";
import invitationsRouter from "./invitations";
import notificationsRouter from "./notifications";
import gamificationRouter from "./gamification";
import feedRouter from "./feed";
import mysteriesRouter from "./mysteries";
import pushRouter from "./push";

const router: IRouter = Router();

// Públicos: salud del servidor y la clave pública VAPID (no es un secreto)
router.use(healthRouter);
router.use("/push", pushRouter);

// El almacenamiento gestiona su propia autenticación por endpoint
router.use(storageRouter);

// Todo lo demás toca datos del grupo: exige sesión.
// Los routers mantienen además sus comprobaciones internas de propiedad.
router.use("/users", requireSession, usersRouter);
router.use("/cries", requireSession, criesRouter);
router.use("/cry-types", requireSession, cryTypesRouter);
router.use("/stats", requireSession, statsRouter);
router.use("/calm", requireSession, calmRouter);
router.use("/groups", requireSession, groupsRouter);
router.use("/invitations", requireSession, invitationsRouter);
router.use("/notifications", requireSession, notificationsRouter);
router.use("/gamification", requireSession, gamificationRouter);
router.use(requireSession, feedRouter); // /feed, /drops, /reactions
router.use("/mysteries", requireSession, mysteriesRouter);

export default router;
