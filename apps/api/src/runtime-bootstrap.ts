import { createPostgresBridgeStore, type PostgresBridgeStore } from "@bridge/database";
import {
  createDemoRuntime,
  createDemoRuntimeWithRepository,
  type DemoRuntime,
  type DemoRuntimeOptions,
} from "@bridge/test-support";
import type { BridgeServiceOptions } from "@bridge/application";

export interface RuntimeBootstrapOptions {
  readonly databaseUrl?: string;
  readonly devSeedDatabaseUrl?: string;
  readonly oidcEnabled: boolean;
  readonly serviceOptions: BridgeServiceOptions;
}

export interface RuntimeBootstrapResult {
  readonly runtime: DemoRuntime;
  readonly postgresStore?: PostgresBridgeStore;
}

export interface RuntimeBootstrapDependencies {
  readonly createMemoryRuntime: typeof createDemoRuntime;
  readonly createPostgresStore: typeof createPostgresBridgeStore;
  readonly createRuntimeWithRepository: typeof createDemoRuntimeWithRepository;
}

const defaultDependencies: RuntimeBootstrapDependencies = {
  createMemoryRuntime: createDemoRuntime,
  createPostgresStore: createPostgresBridgeStore,
  createRuntimeWithRepository: createDemoRuntimeWithRepository,
};

function fixtureOptions(oidcEnabled: boolean, serviceOptions: BridgeServiceOptions): DemoRuntimeOptions {
  return {
    seedFixtures: !oidcEnabled,
    seedQuestion: !oidcEnabled,
    seedArtifact: !oidcEnabled,
    seedShowcase: !oidcEnabled,
    serviceOptions,
  };
}

function localFixtureTarget(value: string, variable: string) {
  // Require an explicit IPv4 literal, port, role and database. No URL options,
  // host lists or environment defaults may select a different target.
  const match = /^postgres(?:ql)?:\/\/[^@/?#\s]+@127\.0\.0\.1:(\d+)\/[a-zA-Z_][a-zA-Z_0-9-]*$/.exec(value);
  const url = URL.canParse(value) ? new URL(value) : undefined;
  if (!match || !url || !url.username || !url.port || url.port === "0") {
    throw new Error(
      `${variable} must specify a PostgreSQL role, 127.0.0.1, an explicit port and database without URL options.`,
    );
  }
  let role: string;
  try {
    role = decodeURIComponent(url.username);
  } catch {
    throw new Error(`${variable} must specify a valid PostgreSQL role.`);
  }
  return { port: url.port, database: url.pathname, role };
}

export async function createRuntimeForServer(
  options: RuntimeBootstrapOptions,
  dependencies: RuntimeBootstrapDependencies = defaultDependencies,
): Promise<RuntimeBootstrapResult> {
  const databaseUrl = options.databaseUrl?.trim();
  const devSeedDatabaseUrl = options.devSeedDatabaseUrl?.trim();

  if (!databaseUrl) {
    if (devSeedDatabaseUrl) {
      throw new Error("BRIDGE_DEV_SEED_DATABASE_URL requires DATABASE_URL.");
    }
    return {
      runtime: await dependencies.createMemoryRuntime(fixtureOptions(options.oidcEnabled, options.serviceOptions)),
    };
  }

  if (!options.oidcEnabled && !devSeedDatabaseUrl) {
    throw new Error(
      "BRIDGE_DEV_SEED_DATABASE_URL is required for durable local development without OIDC. " +
        "Keep DATABASE_URL on a non-superuser NOBYPASSRLS role and use a separate local " +
        "bootstrap connection only for development fixture seeding.",
    );
  }

  const localSeedUrl = options.oidcEnabled ? undefined : devSeedDatabaseUrl;
  if (localSeedUrl) {
    const seedTarget = localFixtureTarget(localSeedUrl, "BRIDGE_DEV_SEED_DATABASE_URL");
    const runtimeTarget = localFixtureTarget(databaseUrl, "DATABASE_URL");
    if (seedTarget.port !== runtimeTarget.port || seedTarget.database !== runtimeTarget.database) {
      throw new Error("The development seed and runtime connections must use the same local port and database.");
    }
    if (seedTarget.role === runtimeTarget.role) {
      throw new Error("The development seed and runtime connections require different PostgreSQL roles.");
    }
  }

  const storeOptions = options.serviceOptions.metrics ? { metrics: options.serviceOptions.metrics } : {};
  const postgresStore = dependencies.createPostgresStore(databaseUrl, storeOptions);
  try {
    if (localSeedUrl) {
      try {
        await postgresStore.repository.checkHealth();
      } catch {
        throw new Error(
          "Local PostgreSQL runtime check failed before fixture seeding. Verify that DATABASE_URL connects " +
            "with a non-superuser NOBYPASSRLS role.",
        );
      }
      const seedStore = dependencies.createPostgresStore(localSeedUrl, storeOptions);
      try {
        await dependencies.createRuntimeWithRepository(
          seedStore.repository,
          fixtureOptions(false, options.serviceOptions),
        );
      } finally {
        await seedStore.close();
      }
    }

    const runtime = await dependencies.createRuntimeWithRepository(postgresStore.repository, {
      seedFixtures: false,
      seedQuestion: false,
      seedArtifact: false,
      seedShowcase: false,
      serviceOptions: options.serviceOptions,
    });
    return { runtime, postgresStore };
  } catch (error) {
    await postgresStore.close().catch(() => undefined);
    throw error;
  }
}
