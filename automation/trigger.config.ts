import { defineConfig } from "@trigger.dev/sdk";

export default defineConfig({
  // Get your project ref from: https://cloud.trigger.dev → Project → Settings
  project: "REPLACE_WITH_TRIGGER_PROJECT_REF",
  dirs: ["./src/trigger"],
  // Required in v4: longest a task may run (seconds). One order = a few Zoho calls.
  maxDuration: 300,
  retries: {
    enabledInDev: true,
    default: {
      maxAttempts: 3,
      minTimeoutInMs: 5000,
      maxTimeoutInMs: 30000,
      factor: 2,
    },
  },
});
