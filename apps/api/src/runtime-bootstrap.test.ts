import { describe, expect, it, vi } from "vitest";

import type { PostgresBridgeStore } from "@bridge/database";
import type { DemoRuntime } from "@bridge/test-support";

import { createRuntimeForServer, type RuntimeBootstrapDependencies } from "./runtime-bootstrap.js";

const serviceOptions = { publicBaseUrl: "http://127.0.0.1:3000" };
const runtime = { repository: {}, service: {}, principals: {} } as unknown as DemoRuntime;
const runtimeUrl = "postgresql://bridge_runtime@127.0.0.1:5433/bridge";
const seedUrl = "postgresql://bridge@127.0.0.1:5433/bridge";

function store(repository: PostgresBridgeStore["repository"]): PostgresBridgeStore {
  return { repository, close: vi.fn(async () => undefined) };
}

describe("createRuntimeForServer", () => {
  it("requires an explicit bootstrap connection for durable development", async () => {
    const close = vi.fn(async () => undefined);
    const createPostgresStoreMock = vi.fn(() => ({
      repository: {} as PostgresBridgeStore["repository"],
      close,
    }));
    const createPostgresStore =
      createPostgresStoreMock as unknown as RuntimeBootstrapDependencies["createPostgresStore"];

    await expect(
      createRuntimeForServer(
        {
          databaseUrl: runtimeUrl,
          oidcEnabled: false,
          serviceOptions,
        },
        {
          createMemoryRuntime: vi.fn(),
          createPostgresStore,
          createRuntimeWithRepository: vi.fn(),
        },
      ),
    ).rejects.toThrow("BRIDGE_DEV_SEED_DATABASE_URL is required");
    expect(createPostgresStoreMock).not.toHaveBeenCalled();
    expect(close).not.toHaveBeenCalled();
  });

  it.each([
    [runtimeUrl, "postgresql://bootstrap@db.example.test:5433/bridge", /BRIDGE_DEV_SEED_DATABASE_URL/],
    ["postgresql://runtime@db.example.test:5433/bridge", seedUrl, /DATABASE_URL/],
    [runtimeUrl, "postgresql://bridge@127.0.0.1:5434/bridge", /same local port and database/],
    [runtimeUrl, "postgresql://bridge@127.0.0.1:5433/bridge_test", /same local port and database/],
    [runtimeUrl, "postgresql://bridge_runtime:unused@127.0.0.1:5433/bridge", /different PostgreSQL roles/],
    [runtimeUrl, "postgresql://%62ridge_runtime@127.0.0.1:5433/bridge", /different PostgreSQL roles/],
    [runtimeUrl, "postgresql://bridge@127.0.0.1:5433/bridge?host=remote.test", /without URL options/],
    [runtimeUrl, "postgresql://bridge@127.0.0.1/bridge", /explicit port/],
  ])("fails before opening a store if the local seed/runtime pair is invalid (%#)", async (databaseUrl, devSeedDatabaseUrl, message) => {
    const dependencies = {
      createMemoryRuntime: vi.fn(),
      createPostgresStore: vi.fn(),
      createRuntimeWithRepository: vi.fn(),
    };
    await expect(
      createRuntimeForServer({ databaseUrl, devSeedDatabaseUrl, oidcEnabled: false, serviceOptions }, dependencies),
    ).rejects.toThrow(message);
    expect(dependencies.createPostgresStore).not.toHaveBeenCalled();
    expect(dependencies.createRuntimeWithRepository).not.toHaveBeenCalled();
  });

  it("keeps the OIDC runtime connection independent of the local seeding guard", async () => {
    const databaseUrl = "postgresql://runtime@db.example.test/bridge?sslmode=require";
    const runtimeStore = store({} as PostgresBridgeStore["repository"]);
    const dependencies = {
      createMemoryRuntime: vi.fn(),
      createPostgresStore: vi.fn(() => runtimeStore),
      createRuntimeWithRepository: vi.fn(async () => runtime),
    };
    await expect(
      createRuntimeForServer({ databaseUrl, oidcEnabled: true, serviceOptions }, dependencies),
    ).resolves.toEqual({ runtime, postgresStore: runtimeStore });
    expect(dependencies.createPostgresStore).toHaveBeenCalledExactlyOnceWith(databaseUrl, {});
    expect(dependencies.createRuntimeWithRepository).toHaveBeenCalledWith(
      runtimeStore.repository,
      expect.objectContaining({ seedFixtures: false }),
    );
  });

  it("seeds through the explicit bootstrap store and serves through the runtime store", async () => {
    const seedRepository = {} as PostgresBridgeStore["repository"];
    const runtimeRepository = {} as PostgresBridgeStore["repository"];
    const seedStore = store(seedRepository);
    const runtimeStore = store(runtimeRepository);
    const createPostgresStoreMock = vi.fn().mockReturnValueOnce(seedStore).mockReturnValueOnce(runtimeStore);
    const createPostgresStore =
      createPostgresStoreMock as unknown as RuntimeBootstrapDependencies["createPostgresStore"];
    const createRuntimeWithRepository = vi.fn(async () => runtime);

    const result = await createRuntimeForServer(
      {
        databaseUrl: runtimeUrl,
        devSeedDatabaseUrl: seedUrl,
        oidcEnabled: false,
        serviceOptions,
      },
      {
        createMemoryRuntime: vi.fn(),
        createPostgresStore,
        createRuntimeWithRepository,
      },
    );

    expect(result).toEqual({ runtime, postgresStore: runtimeStore });
    expect(createPostgresStoreMock).toHaveBeenNthCalledWith(1, seedUrl, {});
    expect(createPostgresStoreMock).toHaveBeenNthCalledWith(2, runtimeUrl, {});
    expect(createRuntimeWithRepository).toHaveBeenNthCalledWith(
      1,
      seedRepository,
      expect.objectContaining({
        seedFixtures: true,
        seedQuestion: true,
        seedArtifact: true,
        seedShowcase: true,
      }),
    );
    expect(createRuntimeWithRepository).toHaveBeenNthCalledWith(
      2,
      runtimeRepository,
      expect.objectContaining({
        seedFixtures: false,
        seedQuestion: false,
        seedArtifact: false,
        seedShowcase: false,
      }),
    );
    expect(seedStore.close).toHaveBeenCalledOnce();
    expect(runtimeStore.close).not.toHaveBeenCalled();
  });
});
