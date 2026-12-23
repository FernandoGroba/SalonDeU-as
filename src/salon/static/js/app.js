import { initBooking } from "./booking.js";
import { initSwatches } from "./swatches.js";
import { initTabs } from "./tabs.js";

document.querySelectorAll("[data-tabs]").forEach(initTabs);
document.querySelectorAll("[data-booking]").forEach(initBooking);
initSwatches();
