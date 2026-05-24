import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.obstetrix.clinical',
  appName: 'Obstetrix Clinical',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
}

export default config
