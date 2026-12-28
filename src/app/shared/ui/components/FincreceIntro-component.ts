import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  DOCUMENT,
  HostListener,
  PLATFORM_ID,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

/* ---------- Datos del logo (viewBox 0 0 5606 3334) ---------- */

interface RawPath {
  id: string;
  d: string;
  delay: number;
  fill?: string;
  fillRule?: 'evenodd' | 'nonzero';
}

interface LogoPath {
  id: string;
  d: string;
  fill: string;
  fillRule: 'evenodd' | 'nonzero';
  delay: number;
  pathDur: number;
  opDur: number;
  fillDelay: number;
  fillDur: number;
}

const EMBLEM: RawPath[] = [
  {
    id: 'arch-1',
    d: 'M5556.03 1684.59C5496.96 1611.58 5407.91 1605.78 5394.26 1605.11C4547.57 1590.6 3928.1 1583.5 3878.33 1587.48C3839.3 1590.6 3810.75 1608.25 3810.75 1608.25C3789.69 1621.27 3778.16 1636.77 3774.43 1641.59C3722.66 1708.49 3610.65 1791.66 3507.29 1788.44C3447.96 1786.59 3368.24 1781.93 3315.75 1764.98L3048.66 1620.77C2819.74 1487.79 2590.82 1354.82 2361.9 1221.84C2361.05 1221.49 2349.37 1216.4 2347.97 1205.5C2347.45 1201.41 2348.56 1197.99 2349.48 1195.92C2352.31 1193.87 2356.67 1191.23 2362.46 1189.6C2371.39 1187.1 2380.5 1187.92 2396.86 1193.45C2408.07 1197.23 2423.51 1203.51 2440.8 1214.11L2688.08 1358.19C2854.43 1437.79 2971.21 1505.13 3048.39 1552.92C3066.02 1563.84 3080.71 1572.81 3095.71 1581.78C3095.72 1581.78 3132.63 1603.87 3165.29 1622.27C3251.13 1670.61 3318.71 1708.67 3400.25 1724.57C3459.57 1736.13 3523.18 1748.54 3585.64 1717.29C3656.99 1681.59 3754.67 1577.43 3697.18 1489.46C3676.36 1457.6 3513.25 1370.24 3469.15 1345.6L3122.97 1133.57C3082.72 1109.05 3046.54 1084.11 3007.81 1062.9C2975.12 1045.03 2914.29 1001.51 2900.67 996.753L2685.57 865.787C2648.47 844.753 2614.37 824.069 2579.44 801.402C2432.87 706.385 2184.71 562.881 2026.54 500.693C1831.93 424.13 1594.82 440.105 1396.72 440.105C1272.76 440.105 25.2772 432.174 10.0562 446.831C-8.00481 464.169 4.00018 1035.26 2.89518 1112.93C1.42818 1213.58 -26.3038 1188.4 270.731 1188.4L1317.28 1189.06C1359.5 1193.82 1401.22 1223.92 1436.15 1241.26L2658.98 1896.53C2697.39 1917.17 2730.72 1937.02 2769.42 1956.81C2904.79 2026.13 2908.42 2050.77 3018.72 2050.11L4940.04 2050.02C5103.75 2045.93 5267.46 2041.84 5431.17 2037.74C5441.76 2033.81 5567.15 1984.88 5594.02 1861.5C5597.67 1844.71 5616.31 1759.11 5556.03 1684.59L5556.03 1684.59Z',
    fill: '#000000',
    fillRule: 'evenodd',
    delay: 0.05,
  },
  {
    id: 'arch-2',
    d: 'M3034.02 980.831C3060.23 995.191 3085.38 1011.19 3109.72 1026.67C3123.21 1035.26 3136.93 1043.99 3151.18 1052.66L3496.55 1264.2L3514.43 1274.09C3662.99 1355.99 3722.17 1395.02 3740.61 1423.23C3763.36 1458.06 3773.26 1498 3769.82 1537.88C3789.68 1522.79 3810.7 1515.84 3832.15 1512.96C3865.93 1508.41 3892.27 1511.63 3897.09 1512.4C3937.88 1518.91 4337.66 1521.4 5387.58 1515.66C5290.14 1029.61 4915.4 661.203 4493.78 519.135C4026.48 361.682 3520.82 433.987 3134.02 726.809C3099.5 752.947 3065.61 782.08 3065.61 782.08C3006.25 832.956 2960.7 879.967 2928.74 915.38C2939.08 920.515 2953.04 929.434 2979.31 946.59C2998.42 959.064 3020.07 973.207 3034.02 980.829L3034.02 980.831Z',
    fill: '#1F3A74',
    delay: 0.12,
  },
  {
    id: 'arch-3',
    d: 'M5347.04 510.405C5183.88 307.949 4991.94 211.331 4887.58 160.749C4767.66 102.626 4364.64 -85.1778 3872.21 45.0212C3439.95 159.312 3201.34 449.229 3128.47 545.807C3100.19 576.356 3070.5 614.809 3039.16 659.191C3006.73 705.118 2978.14 751.843 2972.92 777.366C2998.96 763.903 3017.94 736.843 3041.36 719.279C3065.31 701.321 3086.3 681.786 3109.77 664.008C3109.77 664.008 3123.84 653.421 3137.98 643.352C3174.16 617.587 3364.14 504.929 3493.51 457.39C4022.3 263.084 4526.13 429.246 4526.13 429.246C4986.11 580.944 5233.72 909.648 5315.7 1050.09C5433.16 1251.31 5483.81 1490.53 5483.81 1490.53C5489.26 1516.3 5493.09 1537.77 5495.54 1552.42C5505.94 1552.26 5520.4 1553.09 5536.93 1557.39C5553.58 1561.72 5566.55 1568.07 5575.48 1573.28C5577 1566.25 5579.03 1556.46 5581.28 1544.71C5601.21 1439.35 5685.71 930.651 5347.04 510.406L5347.04 510.405Z',
    fill: '#979392',
    delay: 0.18,
  },
];

const FINCRECE: RawPath[] = [
  {
    id: 'F',
    d: 'M1596.74 2272.14L1596.79 2357.21L1820.69 2357.17V2483.38L1596.79 2483.42L1596.84 2642.22L1415.88 2642.26L1415.78 2145.98L1852.04 2145.89V2272.09L1596.74 2272.14L1596.74 2272.14Z',
    delay: 0.22,
  },
  {
    id: 'I',
    d: 'M1909.55 2145.89L2090.51 2145.84L2090.61 2642.13L1909.65 2642.17L1909.55 2145.89Z',
    delay: 0.28,
  },
  {
    id: 'N',
    d: 'M2706.94 2145.75L2707.04 2642.03H2558.28L2354.3 2416.62L2354.35 2642.08L2177.98 2642.13L2177.88 2145.84L2326.64 2145.79L2530.62 2371.2L2530.57 2145.75H2706.94Z',
    delay: 0.34,
  },
  {
    id: 'C1',
    d: 'M2918.61 2620.38C2873.13 2598.36 2837.44 2567.67 2811.63 2528.2C2785.82 2488.73 2772.89 2443.95 2772.89 2393.87C2772.84 2343.74 2785.77 2298.96 2811.58 2259.49C2837.39 2220.02 2873.03 2189.32 2918.51 2167.35C2964.03 2145.33 3015.15 2134.3 3071.87 2134.3C3124.03 2134.3 3170.51 2142.84 3211.39 2159.78C3252.28 2176.81 3286.03 2201.37 3312.64 2233.55L3198.37 2327.86C3165.17 2289.13 3126.03 2269.74 3081.05 2269.74C3043.26 2269.74 3012.86 2280.96 2989.84 2303.39C2966.83 2325.87 2955.4 2356.06 2955.4 2393.87C2955.4 2431.67 2966.88 2461.77 2989.89 2484.21C3012.91 2506.64 3043.31 2517.86 3081.1 2517.86C3126.08 2517.86 3165.22 2498.52 3198.41 2459.74L3312.68 2554C3286.13 2586.13 3252.38 2610.69 3211.5 2627.72C3170.61 2644.76 3124.13 2653.3 3071.96 2653.3C3015.25 2653.3 2964.14 2642.36 2918.61 2620.39V2620.38Z',
    delay: 0.4,
  },
  {
    id: 'R',
    d: 'M3594.79 2517.07H3545.72L3545.77 2641.85L3364.8 2641.9L3364.7 2145.61L3623.1 2145.56C3672.67 2145.56 3715.9 2153.09 3752.69 2168.23C3789.48 2183.32 3817.84 2205.07 3837.81 2233.46C3857.73 2261.8 3867.71 2294.9 3867.71 2332.7C3867.76 2368.16 3859.02 2399.08 3841.65 2425.58C3824.28 2452.03 3799.22 2473.08 3766.52 2488.68L3879.29 2641.8H3686.1L3594.79 2517.07L3594.79 2517.07ZM3666.83 2289.86C3654.55 2279.66 3636.12 2274.58 3611.61 2274.58H3545.67L3545.72 2390.87H3611.66C3636.17 2390.87 3654.6 2385.79 3666.88 2375.63C3679.11 2365.43 3685.25 2351.12 3685.2 2332.7C3685.2 2314.24 3679.06 2299.97 3666.83 2289.86Z',
    delay: 0.46,
  },
  {
    id: 'E1',
    d: 'M4382.2 2515.5L4382.25 2641.71L3936 2641.76L3935.9 2145.47L4372.16 2145.42V2271.63L4113.82 2271.68V2329.8L4340.76 2329.75L4340.81 2450.28L4113.87 2450.32V2515.55L4382.2 2515.51L4382.2 2515.5Z',
    delay: 0.52,
  },
  {
    id: 'C2',
    d: 'M4576.19 2620.06C4530.71 2598.04 4495.02 2567.34 4469.21 2527.88C4443.4 2488.41 4430.47 2443.63 4430.47 2393.54C4430.42 2343.41 4443.35 2298.64 4469.16 2259.17C4494.97 2219.7 4530.61 2189 4576.09 2167.03C4621.62 2145.01 4672.74 2133.95 4729.45 2133.95C4781.62 2133.95 4828.09 2142.52 4868.98 2159.46C4909.86 2176.49 4943.61 2201.05 4970.22 2233.22L4855.95 2327.53C4822.75 2288.8 4783.61 2269.42 4738.63 2269.42C4700.84 2269.42 4670.44 2280.63 4647.43 2303.07C4624.41 2325.59 4612.98 2355.74 4612.98 2393.54C4612.98 2431.35 4624.46 2461.49 4647.48 2483.88C4670.49 2506.32 4700.89 2517.54 4738.68 2517.54C4783.66 2517.54 4822.8 2498.19 4856 2459.42L4970.27 2553.68C4943.71 2585.81 4909.96 2610.37 4869.08 2627.4C4828.19 2644.44 4781.72 2652.98 4729.55 2652.98C4672.84 2652.98 4621.72 2642.04 4576.19 2620.06V2620.06Z',
    delay: 0.58,
  },
  {
    id: 'E2',
    d: 'M5468.63 2515.27L5468.68 2641.48L5022.44 2641.57L5022.34 2145.29L5458.6 2145.19V2271.4L5200.26 2271.45V2329.56L5427.2 2329.52L5427.25 2450.05L5200.31 2450.09V2515.32L5468.63 2515.27L5468.63 2515.27Z',
    delay: 0.64,
  },
];

const DIVIDER: RawPath[] = [
  {
    id: 'divider',
    d: 'M5468.14 2714.64H40.02V2754.78H5468.14V2714.64Z',
    delay: 0.72,
  },
];

const SOFOM: RawPath[] = [
  {
    id: 'S',
    d: 'M3740.11 3316.6C3716.35 3305.47 3697.93 3289.92 3684.9 3269.79C3671.87 3249.76 3665.33 3226.95 3665.33 3201.42V3177.33C3665.33 3174.97 3666.18 3172.94 3667.97 3171.28C3669.77 3169.66 3671.97 3168.83 3674.51 3168.83L3782.64 3168.79C3785.19 3168.79 3787.34 3169.62 3789.13 3171.23C3790.93 3172.9 3791.83 3174.93 3791.83 3177.28V3195.7C3791.83 3207.06 3794.63 3216.06 3800.27 3222.66C3805.91 3229.26 3813.35 3232.58 3822.53 3232.58C3831.72 3232.58 3839.4 3229.4 3845.5 3223.03C3851.64 3216.61 3854.68 3208.49 3854.68 3198.56C3854.68 3187.67 3850.09 3177.88 3840.9 3169.11C3831.67 3160.39 3813.3 3146.81 3785.69 3128.35C3760.13 3111.36 3739.16 3096.08 3722.84 3082.65C3706.46 3069.17 3692.39 3052.41 3680.66 3032.29C3668.87 3012.25 3662.98 2988.99 3662.98 2962.49C3662.98 2935.58 3669.47 2911.71 3682.5 2890.85C3695.53 2870.07 3713.8 2854.01 3737.32 2842.65C3760.83 2831.3 3787.94 2825.62 3818.59 2825.62C3849.79 2825.62 3877.4 2831.44 3901.41 2843.02C3925.42 2854.56 3943.94 2870.86 3957.02 2891.86C3970.05 2912.91 3976.54 2937.15 3976.54 2964.52V2981.55C3976.54 2983.91 3975.64 2985.94 3973.84 2987.6C3972.05 2989.26 3969.9 2990.05 3967.35 2990.05L3860.02 2990.09C3857.43 2990.09 3855.28 2989.31 3853.48 2987.65C3851.68 2985.99 3850.79 2983.95 3850.79 2981.6V2961.75C3850.79 2951.36 3847.84 2942.87 3842 2936.22C3836.11 2929.62 3828.32 2926.3 3818.59 2926.3C3809.9 2926.3 3802.61 2929.62 3796.77 2936.22C3790.88 2942.87 3787.93 2951.59 3787.93 2962.44C3787.93 2974.26 3792.43 2984.92 3801.36 2994.39C3810.3 3003.8 3828.12 3017.51 3854.68 3035.47C3886.88 3057.72 3911.14 3075.68 3927.51 3089.34C3943.89 3103.05 3956.67 3118.29 3965.85 3135.04C3975.04 3151.84 3979.68 3171.56 3979.68 3194.27C3979.73 3236.78 3965.25 3270.57 3936.4 3295.64C3907.5 3320.75 3869.56 3333.26 3822.53 3333.26C3791.33 3333.26 3763.87 3327.68 3740.11 3316.6Z',
    delay: 0.8,
  },
  {
    id: 'O1',
    d: 'M4059.06 3293.52C4029.65 3267.02 4014.98 3231.38 4014.93 3186.47L4014.88 2972.32C4014.88 2927.91 4029.55 2892.37 4058.96 2865.64C4088.31 2838.96 4127.8 2825.57 4177.42 2825.53C4226.49 2825.53 4265.98 2838.91 4295.88 2865.6C4325.79 2892.32 4340.71 2927.87 4340.71 2972.28L4340.76 3186.42C4340.81 3231.34 4325.88 3266.97 4295.98 3293.47C4266.08 3319.92 4226.59 3333.17 4177.52 3333.17C4127.9 3333.22 4088.41 3319.97 4059.06 3293.52ZM4203.93 3221.5C4210.27 3214.16 4213.51 3204.15 4213.51 3191.36L4213.46 2967.34C4213.46 2954.55 4210.22 2944.53 4203.88 2937.19C4197.44 2929.9 4188.65 2926.2 4177.42 2926.2C4166.19 2926.2 4157.45 2929.9 4151.31 2937.24C4145.22 2944.58 4142.13 2954.59 4142.13 2967.38L4142.18 3191.41C4142.18 3204.19 4145.27 3214.21 4151.36 3221.55C4157.55 3228.84 4166.24 3232.49 4177.52 3232.49C4188.8 3232.49 4197.54 3228.84 4203.93 3221.5Z',
    delay: 0.85,
  },
  {
    id: 'F',
    d: 'M4679.98 2929.3C4678.18 2930.96 4676.03 2931.79 4673.49 2931.79L4519.38 2931.84C4516.78 2931.84 4515.54 2933.04 4515.54 2935.39L4515.59 3024.71C4515.59 3027.07 4516.83 3028.27 4519.43 3028.27H4603.75C4606.29 3028.27 4608.49 3029.1 4610.29 3030.76C4612.08 3032.42 4612.98 3034.41 4612.98 3036.76V3121.15C4612.98 3123.5 4612.08 3125.49 4610.29 3127.15C4608.49 3128.81 4606.29 3129.64 4603.75 3129.64H4519.43C4516.83 3129.64 4515.59 3130.84 4515.59 3133.19L4515.64 3318.95C4515.64 3321.3 4514.74 3323.29 4512.94 3324.95C4511.14 3326.61 4509 3327.44 4506.45 3327.44H4397.57C4394.98 3327.44 4392.83 3326.61 4391.03 3325C4389.24 3323.33 4388.39 3321.35 4388.39 3319L4388.29 2839.7C4388.29 2837.34 4389.14 2835.36 4390.93 2833.7C4392.73 2831.99 4394.88 2831.16 4397.47 2831.16L4673.49 2831.11C4676.03 2831.11 4678.18 2831.94 4679.98 2833.6C4681.77 2835.27 4682.67 2837.25 4682.67 2839.6V2923.3C4682.67 2925.65 4681.77 2927.64 4679.98 2929.3L4679.98 2929.3Z',
    delay: 0.9,
  },
  {
    id: 'O2',
    d: 'M4753.71 3293.38C4724.31 3266.88 4709.63 3231.24 4709.58 3186.33L4709.53 2972.18C4709.53 2927.78 4724.21 2892.23 4753.61 2865.5C4782.97 2838.82 4822.45 2825.43 4872.07 2825.39C4921.15 2825.39 4960.63 2838.78 4990.54 2865.46C5020.44 2892.19 5035.37 2927.73 5035.37 2972.14L5035.42 3186.28C5035.47 3231.2 5020.54 3266.83 4990.64 3293.33C4960.73 3319.78 4921.25 3333.03 4872.17 3333.03C4822.55 3333.08 4783.06 3319.83 4753.71 3293.38ZM4898.58 3221.37C4904.92 3214.03 4908.17 3204.01 4908.17 3191.22L4908.12 2967.2C4908.12 2954.41 4904.87 2944.39 4898.53 2937.05C4892.09 2929.76 4883.31 2926.07 4872.07 2926.07C4860.79 2926.11 4852.11 2929.81 4845.97 2937.1C4839.88 2944.44 4836.78 2954.46 4836.78 2967.24L4836.83 3191.27C4836.83 3204.05 4839.92 3214.07 4846.02 3221.41C4852.21 3228.75 4860.89 3232.4 4872.17 3232.35C4883.41 3232.35 4892.19 3228.71 4898.58 3221.37Z',
    delay: 0.95,
  },
  {
    id: 'M',
    d: 'M5082.59 3324.86C5080.8 3323.2 5079.9 3321.21 5079.9 3318.86L5079.8 2839.56C5079.8 2837.21 5080.7 2835.22 5082.49 2833.56C5084.29 2831.9 5086.44 2831.07 5088.98 2831.07L5195.56 2831.02C5200.66 2831.02 5204.25 2833.14 5206.3 2837.39L5266.9 2948.73C5268.4 2950.63 5269.95 2950.63 5271.49 2948.73L5332.05 2837.39C5334.59 2833.14 5338.19 2831.02 5342.78 2830.97H5450.11C5452.66 2830.97 5454.86 2831.8 5456.65 2833.47C5458.45 2835.13 5459.35 2837.11 5459.35 2839.47L5459.45 3318.77C5459.45 3321.12 5458.55 3323.11 5456.75 3324.77C5454.95 3326.43 5452.76 3327.26 5450.21 3327.26L5341.33 3327.31C5338.79 3327.31 5336.64 3326.48 5334.84 3324.81C5333.05 3323.15 5332.15 3321.17 5332.15 3318.81L5332.1 3020.33C5332.1 3018.44 5331.6 3017.38 5330.55 3017.14C5329.55 3016.91 5328.5 3017.47 5327.51 3018.9L5274.59 3111.08C5272.54 3115.33 5270.99 3117.45 5270 3117.45C5268.95 3117.45 5267.2 3115.33 5264.6 3111.08L5211.74 3017.47C5210.69 3016.08 5209.69 3015.48 5208.64 3015.71C5207.64 3015.94 5207.14 3017.01 5207.14 3018.9L5207.19 3318.81C5207.19 3321.17 5206.3 3323.15 5204.5 3324.81C5202.7 3326.48 5200.5 3327.31 5197.96 3327.31L5089.08 3327.35C5086.53 3327.35 5084.39 3326.52 5082.59 3324.86L5082.59 3324.86Z',
    delay: 1.0,
  },
];

const build = (
  list: RawPath[],
  prefix: string,
  fill: string | null,
  t: { pathDur: number; opDur: number; fillDelay: number; fillDur: number },
): LogoPath[] =>
  list.map((p) => ({
    id: `${prefix}-${p.id}`,
    d: p.d,
    fill: p.fill ?? fill ?? '#000',
    fillRule: p.fillRule ?? 'nonzero',
    delay: p.delay,
    ...t,
  }));

const LOGO_PATHS: LogoPath[] = [
  ...build(EMBLEM, 'emblem', null, { pathDur: 0.85, opDur: 0.15, fillDelay: 0.85, fillDur: 0.35 }),
  ...build(FINCRECE, 'fincrece', '#1F3A74', { pathDur: 0.65, opDur: 0.12, fillDelay: 0.9, fillDur: 0.35 }),
  ...build(DIVIDER, 'divider', '#13110C', { pathDur: 0.5, opDur: 0.15, fillDelay: 0.98, fillDur: 0.3 }),
  ...build(SOFOM, 'sofom', '#13110C', { pathDur: 0.5, opDur: 0.12, fillDelay: 1.05, fillDur: 0.3 }),
];

/* ---------- Componente ---------- */

export interface SplashIntroConfig {
  isActive: boolean;
  message: string;
}

const DEFAULT_MESSAGE = '18 años de compromiso';
const KEY_ACTIVE = 'fincrece_splash_active';
const KEY_MESSAGE = 'fincrece_splash_message';

@Component({
  selector: 'app-fincrece-splash-intro',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (show() && config().isActive) {
      <div
        class="fixed inset-0 z-[999999] select-none overflow-hidden bg-white/98 backdrop-blur-md"
        [class.pointer-events-none]="isLeaving()"
        [class.cursor-pointer]="!isLeaving()"
        [style.opacity]="isLeaving() ? 0 : 1"
        [style.transition]="overlayTransition()"
        (click)="dismiss(false)"
        role="dialog"
        aria-label="Bienvenido a FINCRECE SOFOM"
      >
        <div class="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6">
          <div
            class="relative aspect-[5606/3334] w-full max-w-[280px] shrink-0 sm:max-w-[380px] md:max-w-[440px]"
            [style.opacity]="isLeaving() ? 0 : 1"
            [style.filter]="isLeaving() ? 'blur(14px)' : 'blur(0)'"
            [style.transform]="isLeaving() ? 'scale(1.08)' : 'scale(1)'"
            [style.transition]="logoTransition()"
          >
            <svg
              viewBox="0 0 5606 3334"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              class="h-full w-full overflow-visible"
            >
              @for (p of paths; track p.id) {
                <svg:path
                  class="logo-path"
                  pathLength="1"
                  stroke-width="14"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  [attr.d]="p.d"
                  [attr.fill]="p.fill"
                  [attr.stroke]="p.fill"
                  [attr.fill-rule]="p.fillRule"
                  [attr.clip-rule]="p.fillRule"
                  [style.--delay.s]="p.delay"
                  [style.--path-dur.s]="p.pathDur"
                  [style.--op-dur.s]="p.opDur"
                  [style.--fill-delay.s]="p.fillDelay"
                  [style.--fill-dur.s]="p.fillDur"
                />
              }
            </svg>
          </div>

          <div
            class="message mt-6 flex items-center gap-2.5 sm:mt-7"
            [class.message--hidden]="isLeaving()"
            [style.transition-duration.s]="isFast() ? 0.12 : 0.2"
          >
            <span class="h-1.5 w-1.5 rounded-full bg-[#c98b2c]"></span>
            <span class="text-xs font-semibold uppercase tracking-[0.24em] text-[#1F3A74] sm:text-sm">
              {{ config().message || defaultMessage }}
            </span>
            <span class="h-1.5 w-1.5 rounded-full bg-[#c98b2c]"></span>
          </div>
        </div>
      </div>
    }
  `,
  styles: `
    .logo-path {
      stroke-dasharray: 1;
      stroke-dashoffset: 1;
      opacity: 0;
      fill-opacity: 0;
      animation:
        draw var(--path-dur) cubic-bezier(0.16, 1, 0.3, 1) var(--delay) forwards,
        appear var(--op-dur) linear var(--delay) forwards,
        fill-in var(--fill-dur) ease-out var(--fill-delay) forwards;
    }
    @keyframes draw {
      to { stroke-dashoffset: 0; }
    }
    @keyframes appear {
      to { opacity: 1; }
    }
    @keyframes fill-in {
      to { fill-opacity: 1; }
    }

    .message {
      opacity: 0;
      transform: translateY(10px);
      animation: msg-in 0.5s cubic-bezier(0.16, 1, 0.3, 1) 1.1s forwards;
      transition-property: opacity, transform;
    }
    .message--hidden {
      animation: none;
      opacity: 0;
      transform: translateY(8px);
    }
    @keyframes msg-in {
      to { opacity: 1; transform: translateY(0); }
    }
  `,
})
export class FincreceSplashIntroComponent {
  private readonly http = inject(HttpClient);
  private readonly doc = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  protected readonly paths = LOGO_PATHS;
  protected readonly defaultMessage = DEFAULT_MESSAGE;

  protected readonly config = signal<SplashIntroConfig>(this.readCachedConfig());
  protected readonly show = signal<boolean>(this.readCachedShow());
  protected readonly isLeaving = signal(false);
  protected readonly isFast = signal(false);

  /** El logo se disuelve en su lugar: se desenfoca, crece un poco y se desvanece */
  protected readonly logoTransition = computed(() => {
    const d = this.isFast() ? 0.3 : 0.8;
    const ease = 'cubic-bezier(0.4, 0, 0.2, 1)';
    return `opacity ${d}s ${ease}, filter ${d}s ${ease}, transform ${d}s ${ease}`;
  });

  /** El fondo se va un poco después, para que se note el logo disolviéndose */
  protected readonly overlayTransition = computed(() =>
    this.isFast() ? 'opacity 0.3s ease-in-out' : 'opacity 0.7s ease-in-out 0.25s',
  );

  private cleanupTimer: ReturnType<typeof setTimeout> | null = null;
  private touchStartY = 0;

  constructor() {
    if (!this.isBrowser) return;

    this.destroyRef.onDestroy(() => {
      if (this.cleanupTimer) clearTimeout(this.cleanupTimer);
      this.doc.body.style.overflow = '';
    });

    this.syncConfig();

    // Bloquea el scroll y programa la salida automática mientras el splash esté activo
    effect((onCleanup) => {
      if (this.show() && this.config().isActive) {
        const body = this.doc.body;
        const original = body.style.overflow;
        body.style.overflow = 'hidden';

        const dismissTimer = setTimeout(() => this.dismiss(false), 2200);

        onCleanup(() => {
          body.style.overflow = original;
          clearTimeout(dismissTimer);
        });
      } else {
        this.doc.body.style.overflow = '';
      }
    });
  }

  /** Sincroniza la configuración desde la API pública */
  private syncConfig(): void {
    this.http
      .get<{ data?: Partial<SplashIntroConfig> } & Partial<SplashIntroConfig>>(
        '/api/v1/public/splash-intro',
      )
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (json) => {
          const data = json?.data ?? json;
          if (!data) return;
          const active = data.isActive !== false;
          const message = data.message || DEFAULT_MESSAGE;

          try {
            sessionStorage.setItem(KEY_ACTIVE, String(active));
            sessionStorage.setItem(KEY_MESSAGE, message);
          } catch {
            // ignore
          }

          this.config.set({ isActive: active, message });
          if (!active) this.show.set(false);
        },
        error: () => {
          // Sin red / error del servidor: se mantienen los valores por defecto
        },
      });
  }

  /** Disuelve el splash en su lugar y lo desmonta al terminar */
  dismiss(fast = false): void {
    if (this.isLeaving() || !this.show()) {
      if (fast && !this.isFast()) this.isFast.set(true);
      return;
    }

    if (fast) {
      this.isFast.set(true);
      this.doc.body.style.overflow = '';
    }

    this.isLeaving.set(true);

    if (this.cleanupTimer) clearTimeout(this.cleanupTimer);
    this.cleanupTimer = setTimeout(
      () => {
        this.show.set(false);
        this.doc.body.style.overflow = '';
      },
      fast ? 350 : 1000,
    );
  }

  /* ---- Gestos de scroll / teclado que aceleran la salida ---- */

  private get active(): boolean {
    return this.show() && this.config().isActive;
  }

  @HostListener('window:wheel', ['$event'])
  onWheel(e: WheelEvent): void {
    if (this.active && (Math.abs(e.deltaY) > 2 || Math.abs(e.deltaX) > 2)) {
      this.dismiss(true);
    }
  }

  @HostListener('window:touchstart', ['$event'])
  onTouchStart(e: TouchEvent): void {
    if (this.active && e.touches.length > 0) this.touchStartY = e.touches[0].clientY;
  }

  @HostListener('window:touchmove', ['$event'])
  onTouchMove(e: TouchEvent): void {
    if (this.active && e.touches.length > 0) {
      if (Math.abs(e.touches[0].clientY - this.touchStartY) > 8) this.dismiss(true);
    }
  }

  @HostListener('window:keydown', ['$event'])
  onKeyDown(e: KeyboardEvent): void {
    if (!this.active) return;
    if (['Escape', 'ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', ' '].includes(e.key)) {
      this.dismiss(true);
    }
  }

  /* ---- Caché de sesión ---- */

  private readCachedConfig(): SplashIntroConfig {
    if (this.isBrowser) {
      try {
        const active = sessionStorage.getItem(KEY_ACTIVE);
        const msg = sessionStorage.getItem(KEY_MESSAGE);
        return {
          isActive: active !== null ? active === 'true' : true,
          message: msg || DEFAULT_MESSAGE,
        };
      } catch {
        // ignore
      }
    }
    return { isActive: true, message: DEFAULT_MESSAGE };
  }

  private readCachedShow(): boolean {
    if (this.isBrowser) {
      try {
        if (sessionStorage.getItem(KEY_ACTIVE) === 'false') return false;
      } catch {
        // ignore
      }
    }
    return true;
  }
}