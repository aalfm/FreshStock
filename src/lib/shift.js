import { withTransaction } from "./db";
import {
  calculateReconciliation,
  executeCloseShift,
  executeCorrectClosedShift,
  executeOpenShift,
  executeShiftCashMovement,
} from "./shiftCore";

export { calculateReconciliation };

export async function openCashierShift(params) {
  return executeOpenShift(withTransaction, params);
}

export async function addShiftCashMovement(params) {
  return executeShiftCashMovement(withTransaction, params);
}

export async function closeCashierShift(params) {
  return executeCloseShift(withTransaction, params);
}

export async function correctClosedShift(params) {
  return executeCorrectClosedShift(withTransaction, params);
}
