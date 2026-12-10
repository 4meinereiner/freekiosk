import {Platform, requireNativeComponent, type ColorValue, type ViewProps} from 'react-native';

export type ArcProps = ViewProps & {fraction: number; ink: ColorValue};
const HoerweltArc = Platform.OS === 'android' ? requireNativeComponent<ArcProps>('HoerweltArc') : null;
export default HoerweltArc;
