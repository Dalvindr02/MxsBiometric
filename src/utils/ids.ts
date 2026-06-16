import uuid from 'react-native-uuid';

export const createLocalId = (prefix: string) => `${prefix}_${uuid.v4()}`;
