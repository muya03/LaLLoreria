import { Router, type IRouter } from "express";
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

const router: IRouter = Router();

router.use(healthRouter);
router.use(storageRouter);
router.use("/users", usersRouter);
router.use("/cries", criesRouter);
router.use("/cry-types", cryTypesRouter);
router.use("/stats", statsRouter);
router.use("/calm", calmRouter);
router.use("/groups", groupsRouter);
router.use("/invitations", invitationsRouter);
router.use("/notifications", notificationsRouter);
router.use("/gamification", gamificationRouter);
router.use(feedRouter); // /feed, /drops, /reactions
router.use("/mysteries", mysteriesRouter);

export default router;
