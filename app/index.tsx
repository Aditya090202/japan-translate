import ImagePickerExample from "@/components/image-picker-example";
import { View } from "react-native";

export default function Index() {
  return (
    <View
      style={{
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      <ImagePickerExample />
    </View>
  );
}
