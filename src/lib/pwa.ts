const PUBLIC_PATHS = ["/", "/login", "/registro", "/pending", "/blocked", "/auth/callback"];

export function isStandaloneMode(
  displayModeStandalone: boolean,
  iosStandalone: boolean
): boolean {
  return displayModeStandalone || iosStandalone;
}

export function shouldOfferPwaInstall(pathname: string, isInstalled: boolean): boolean {
  if (isInstalled) return false;
  return !PUBLIC_PATHS.some((path) => pathname === path || pathname.startsWith(path + "/"));
}

export function isIosDevice(userAgent: string): boolean {
  return /iphone|ipad|ipod/i.test(userAgent);
}
