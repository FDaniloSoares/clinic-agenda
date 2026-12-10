export const formatCurrencyInBRL = (value: number) => {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "BRL",
  }).format(value / 100);
};
