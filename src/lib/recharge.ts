import { appConfig } from '../config/appConfig';

export interface RechargeTier {
  payCny: number;
  creditUsd: number;
}

export interface RechargeQuote {
  payCny: number;
  creditUsd: number;
  bonusUsd: number;
}

export function rechargeBonusUsd(tier: RechargeTier): number {
  return Math.max(0, Math.round((tier.creditUsd - tier.payCny) * 100) / 100);
}

export function quoteRecharge(payCny: number): RechargeQuote {
  const matched = appConfig.rechargeTiers.find((tier) => tier.payCny === payCny);
  if (matched) {
    return {
      payCny,
      creditUsd: matched.creditUsd,
      bonusUsd: rechargeBonusUsd(matched),
    };
  }
  return {
    payCny,
    creditUsd: payCny,
    bonusUsd: 0,
  };
}
