import { DatacoreApi, DatacoreLocalApi } from "./datacore";

declare global {
    const dc: DatacoreLocalApi;
    const datacore: DatacoreApi;
}

export {}