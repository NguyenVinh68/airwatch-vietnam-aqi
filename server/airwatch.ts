import { TRPCError } from "@trpc/server";
import { z } from "zod";
import {
  createStation,
  deleteStation,
  listStations,
  seedMissingStations,
  setStationActive,
  updateStation,
} from "./database";
import { adminProcedure, publicProcedure, router } from "./trpc";

const stationInput = z.object({
  name: z.string().trim().min(2, "Tên khu vực cần ít nhất 2 ký tự.").max(100),
  city: z.string().trim().min(2, "Tỉnh/thành cần ít nhất 2 ký tự.").max(100),
  latitude: z.number().min(-90, "Vĩ độ phải từ -90 đến 90.").max(90, "Vĩ độ phải từ -90 đến 90."),
  longitude: z.number().min(-180, "Kinh độ phải từ -180 đến 180.").max(180, "Kinh độ phải từ -180 đến 180."),
  active: z.boolean().default(true),
});

function mapStationError(error: unknown): never {
  if (error instanceof Error && error.message === "DUPLICATE_STATION") {
    throw new TRPCError({ code: "CONFLICT", message: "Khu vực này đã có trong danh mục." });
  }
  throw error;
}

export const airwatchRouter = router({
  stations: publicProcedure.query(() => listStations(true)),
  admin: router({
    stations: adminProcedure.query(() => listStations(false)),
    createStation: adminProcedure.input(stationInput).mutation(async ({ input }) => {
      try {
        return await createStation(input);
      } catch (error) {
        return mapStationError(error);
      }
    }),
    updateStation: adminProcedure
      .input(z.object({ id: z.number().int().positive() }).extend(stationInput.shape))
      .mutation(async ({ input }) => {
        const { id, ...values } = input;
        try {
          if (!(await updateStation(id, values))) throw new TRPCError({ code: "NOT_FOUND", message: "Không tìm thấy khu vực." });
          return { success: true };
        } catch (error) {
          return mapStationError(error);
        }
      }),
    toggleStationActive: adminProcedure
      .input(z.object({ id: z.number().int().positive(), active: z.boolean() }))
      .mutation(async ({ input }) => {
        if (!(await setStationActive(input.id, input.active))) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Không tìm thấy khu vực." });
        }
        return { success: true };
      }),
    deleteStation: adminProcedure.input(z.object({ id: z.number().int().positive() })).mutation(async ({ input }) => {
      if (!(await deleteStation(input.id))) throw new TRPCError({ code: "NOT_FOUND", message: "Không tìm thấy khu vực." });
      return { success: true };
    }),
    seedSampleStations: adminProcedure.mutation(async () => ({ success: true, added: await seedMissingStations() })),
  }),
});
