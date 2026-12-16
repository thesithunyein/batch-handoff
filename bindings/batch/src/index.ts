export { Client } from "./client.js";
export * from "./types.js";

export const networks = {
  testnet: {
    networkPassphrase: "Test SDF Network ; September 2015",
    contractId: "CD5XMYBON3N32MMKDECWJ5UFGDZ2APJKHD7YU4AV3CUCKE5WSVJZDY6B",
  },
} as const;