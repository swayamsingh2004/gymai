import pino from "pino";

const logger = pino({
    level: process.env.NODE_ENV === "production" ? "info" : "debug",
    // Never write login tokens to the logs
    redact: ["req.headers.cookie", "req.headers.authorization", 'res.headers["set-cookie"]'],
    transport: process.env.NODE_ENV !== "production" ? {
        target: "pino-pretty",
        options: {
            colorize: true,
            translateTime: "SYS:standard",
            ignore: "pid,hostname"
        }
    } : undefined
});

export default logger;