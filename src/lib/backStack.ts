/**
 * Lets the phone's Back button (or back swipe) close what is open on top instead of leaving the page,
 * as in an installed app. Each open sheet adds one history step and takes it away again when closed.
 */
interface Layer {
  close: () => void;
}

const layers: Layer[] = [];
let skip = 0; // steps back that we made ourselves
let listening = false;

function onPop() {
  if (skip > 0) {
    skip--;
    return;
  }
  layers.pop()?.close();
}

/** Call when something opens; the returned function must run when it closes. */
export function pushLayer(close: () => void): () => void {
  if (!listening) {
    window.addEventListener("popstate", onPop);
    listening = true;
  }
  const layer: Layer = { close };
  // A tick later, so React's double run of effects in development adds a single step.
  const timer = window.setTimeout(() => {
    layers.push(layer);
    window.history.pushState({ ...window.history.state, layer: true }, "");
  }, 0);
  return () => {
    window.clearTimeout(timer);
    const at = layers.indexOf(layer);
    if (at < 0) return; // closed by Back: its step is already gone
    layers.splice(at, 1);
    // After following a link the step now belongs to the new page and must stay.
    if (window.history.state?.layer) {
      skip++;
      window.history.back();
    }
  };
}

/** For a link inside a sheet: the page it opens replaces the sheet's step, so closing must not go back. */
export function dropLayer(): void {
  layers.pop();
}
