import { Module } from "@nestjs/common";
import { loggerOptions } from "@starter/logger";
import { LoggerModule } from "nestjs-pino";

import { AuthModule } from "./auth/auth.module.js";
import { ClientConfigModule } from "./client-config/client-config.module.js";
import { ConfigModule } from "./config/app-config.js";
import { HealthModule } from "./health/health.module.js";
import { PrismaModule } from "./prisma/prisma.service.js";
import { RedisModule } from "./queues.module.js";
import { TodosModule } from "./todos/todos.module.js";

@Module({
    imports: [
        LoggerModule.forRoot({
            pinoHttp: {
                ...loggerOptions(),
                autoLogging: { ignore: req => req.url?.startsWith("/api/health") ?? false }
            }
        }),
        ConfigModule,
        PrismaModule,
        RedisModule,
        AuthModule,
        HealthModule,
        ClientConfigModule,
        TodosModule
    ]
})
export class AppModule {}
