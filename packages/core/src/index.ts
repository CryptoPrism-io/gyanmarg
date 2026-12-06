export * from './types/index.ts';
export * from './store/index.ts';
export * from './sync/index.ts';

export const POLYMIND_CONFIG = {
  apiBaseUrl: 'https://dqr544m5uud7tam2f4kawetwsu0xguno.lambda-url.us-east-1.on.aws',
  assetCdnBaseUrl: 'https://d38xyhaonwcjz3.cloudfront.net/',
  xpPerLevel: 500,
} as const;
