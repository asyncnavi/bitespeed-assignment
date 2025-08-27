import express, { Request, Response } from "express";
import { IdentityService } from "./identityService";
import { DatabaseService } from "./database";
import { IdentifyRequest } from "./types";
import { ValidationUtils } from "./utils";

export class Server {
  private app: express.Application;
  private identityService: IdentityService;
  private db: DatabaseService;

  constructor() {
    this.app = express();
    this.db = new DatabaseService();
    this.identityService = new IdentityService(this.db);
    this.setupMiddleware();
    this.setupRoutes();
  }

  private setupMiddleware(): void {
    this.app.use(express.json());
  }

  private setupRoutes(): void {
    // Health check
    this.app.get("/health", (req: Request, res: Response) => {
      res.status(200).json({
        status: "OK",
        timestamp: new Date().toISOString(),
      });
    });

    // Main endpoint
    this.app.post(
      "/identify",
      async (req: Request, res: Response): Promise<void> => {
        try {
          const identifyRequest: IdentifyRequest = req.body;
          const { email, phoneNumber } = identifyRequest;

          const validation = ValidationUtils.validateInputs(email, phoneNumber);

          if (!validation.isValid) {
            res.status(400).json({
              error: validation.errors[0],
            });
            return;
          }

          const result = await this.identityService.identify(identifyRequest);
          res.status(200).json(result);
        } catch (error) {
          console.error("Error processing identify request:", error);
          res.status(500).json({
            error: "Internal server error",
          });
        }
      },
    );
  }

  public start(port: number = 3000): void {
    this.app.listen(port, () => {
      console.log(`Identity Reconciliation Service is running on port ${port}`);
    });
  }

  public getApp(): express.Application {
    return this.app;
  }

  public async shutdown(): Promise<void> {
    this.db.close();
  }
}
