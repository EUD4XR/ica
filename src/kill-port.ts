import { execSync } from "child_process";

export function killPort(port: number): void {
    try {
        const cmd =
            process.platform === "win32"
                ? `netstat -ano | findstr :${port}`
                : `lsof -ti :${port}`;

        const stdout = execSync(cmd, { encoding: "utf8" });

        const pids = stdout
            .split("\n")
            .map(line => line.trim().split(/\s+/).pop())
            .filter((pid): pid is string => !!pid && pid !== "0");

        pids.forEach(pid => {
            const killCmd =
                process.platform === "win32"
                    ? `taskkill /PID ${pid} /F`
                    : `kill -9 ${pid}`;

            try {
                execSync(killCmd);
            } catch {
                // Ignora errori durante il kill
            }
        });
    } catch {
        // Nessun processo in ascolto su questa porta
    }
}