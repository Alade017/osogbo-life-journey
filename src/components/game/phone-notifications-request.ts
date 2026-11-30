/** Any bell in the game asks the phone to show its notifications on the home screen. */
export const OPEN_PHONE_NOTIFICATIONS_EVENT = "osogbo:open-phone-notifications";

export function requestPhoneNotifications(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(OPEN_PHONE_NOTIFICATIONS_EVENT));
}
