import React from "react";
import SellerAccounts from "../components/SellerAccounts";

/** Manufacturer accounts, from GET /users?role=Manufacturer. */
const Manufacturers: React.FC = () => (
  <SellerAccounts title="Manufacturers" roles={["Manufacturer"]} itemLabel="Manufacturers" />
);

export default Manufacturers;
