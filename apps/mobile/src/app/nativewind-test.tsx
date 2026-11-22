
import { View, Text } from 'react-native';

export default function NativeWindTest() {
  return (
    <View className="flex-1 items-center justify-center bg-slate-950 px-6">
      <View className="w-full rounded-3xl bg-white p-6">
        <Text className="text-center text-3xl font-bold text-slate-900">
          Roomie
        </Text>

        <Text className="mt-3 text-center text-base text-slate-600">
          NativeWind styling test
        </Text>

        <View className="mt-6 rounded-xl bg-emerald-500 p-4">
          <Text className="text-center font-semibold text-white">
            Styling is working!
          </Text>
        </View>
      </View>
    </View>
  );
}
