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

export default router;
