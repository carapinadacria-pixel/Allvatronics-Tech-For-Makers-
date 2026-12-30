import React from "react";
import { Point } from "../types";

export interface ProtoboardPinContextValue {
  hidePinDots: boolean;
  pinCoords: Point[];
}

export const ProtoboardPinContext = React.createContext<ProtoboardPinContextValue>({
  hidePinDots: false,
  pinCoords: [],
});
