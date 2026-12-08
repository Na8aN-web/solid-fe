import React from "react";
import SellerAccounts from "../components/SellerAccounts";

/** Partner sellers: Importers and SubDistributors (Manufacturers have their own page). */
const Partners: React.FC = () => (
  <SellerAccounts
    title="Partners"
    roles={["Importer", "SubDistributor"]}
    itemLabel="Partners"
  />
);

export default Partners;
