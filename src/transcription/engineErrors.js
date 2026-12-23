import { AppError, messageOf } from "../domain/errors.js";

/**
 * Says what went wrong with the speech model in words a person can use. There are two cases: its files did not arrive, or they did and the
 * graphics chip could not run them (too little memory, or an old driver).
 * @param {unknown} e
 * @param {{ downloaded: boolean }} state downloaded: all the model's files are on this computer.
 */
export function explainEngineError(e, { downloaded }) {
  console.warn("The speech model failed.", messageOf(e));
  return downloaded
    ? new AppError("model-failed", "This computer's graphics chip could not run the speech model.")
    : new AppError("download-failed", "The speech model could not be downloaded. Check your internet connection and try again.");
}
