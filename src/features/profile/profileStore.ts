export type ProfileDraft = {
  firstName: string;
  lastName: string;
  username: string;
  photo: Blob;
};

export type CreatorProfile = {
  userId: string;
  firstName: string;
  lastName: string;
  username: string;
  photoUrl: string | null;
  completed: boolean;
};
