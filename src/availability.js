import { createContext, useContext } from "react";
import { publicOffers } from "./pricing";

export const Offers = createContext(publicOffers([]));

export function useOffer(sku) {
  return useContext(Offers)[sku];
}

export function useAvailability(sku) {
  return useOffer(sku)?.available;
}
