import type { ExpoConfig } from 'expo/config'

export declare const withXcodeEnv: (
  config: ExpoConfig,
  variables: Record<string, string | undefined>,
) => ExpoConfig
