declare module 'expo-image-picker' {
  export type PermissionResponse = { granted: boolean };
  export type ImagePickerAsset = {
    base64?: string | null;
    file?: File;
    mimeType?: string | null;
    uri: string;
  };
  export type ImagePickerResult =
    | { canceled: true; assets: null }
    | { canceled: false; assets: ImagePickerAsset[] };

  export function requestCameraPermissionsAsync(): Promise<PermissionResponse>;
  export function requestMediaLibraryPermissionsAsync(): Promise<PermissionResponse>;
  export function launchCameraAsync(options: {
    allowsEditing?: boolean;
    aspect?: [number, number];
    base64?: boolean;
    mediaTypes?: string[];
    quality?: number;
  }): Promise<ImagePickerResult>;
  export function launchImageLibraryAsync(options: {
    allowsEditing?: boolean;
    aspect?: [number, number];
    base64?: boolean;
    mediaTypes?: string[];
    quality?: number;
  }): Promise<ImagePickerResult>;
}
