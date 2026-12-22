import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useAuth } from "./AuthContext";
import { canOpenPath, hasGrant, loadAccessProfile } from "../lib/access";
import { isSuperAdmin } from "../lib/hcd";

const AccessContext = createContext(null);

export function AccessProvider({ children }) {
  const { user, hasToken, booting } = useAuth();
  const [ready, setReady] = useState(false);
  const [grants, setGrants] = useState([]);
  const [superAdmin, setSuperAdmin] = useState(false);

  const roleKey = Array.isArray(user?.roleCodes)
    ? user.roleCodes.join(",")
    : "";

  useEffect(() => {
    if (booting) {
      setReady(false);
      return undefined;
    }

    let active = true;
    setReady(false);

    loadAccessProfile(user)
      .then((profile) => {
        if (!active) return;
        setSuperAdmin(Boolean(profile.superAdmin));
        setGrants(Array.isArray(profile.grants) ? profile.grants : []);
        setReady(true);
      })
      .catch(() => {
        if (!active) return;
        setSuperAdmin(isSuperAdmin(user));
        setGrants([]);
        setReady(true);
      });

    return () => {
      active = false;
    };
  }, [booting, hasToken, roleKey, user]);

  const value = useMemo(() => {
    function can(resourceCode, flag) {
      if (superAdmin || isSuperAdmin(user)) return true;
      return hasGrant(grants, resourceCode, flag);
    }

    function canOpen(pathname) {
      if (!ready) return false;
      return canOpenPath(user, grants, pathname);
    }

    return {
      ready,
      grants,
      superAdmin: superAdmin || isSuperAdmin(user),
      can,
      canOpen,
      canExportReports: can("REPORTS", "canExport"),
    };
  }, [grants, ready, superAdmin, user]);

  return (
    <AccessContext.Provider value={value}>{children}</AccessContext.Provider>
  );
}

export function useAccess() {
  const ctx = useContext(AccessContext);
  if (!ctx) {
    throw new Error("useAccess must be used within AccessProvider");
  }
  return ctx;
}
