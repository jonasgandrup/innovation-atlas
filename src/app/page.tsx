import { Atlas } from "@/components/atlas/atlas";
import { Announcer } from "@/components/atlas/announce";

export default function Home() {
  return (
    <Announcer>
      <Atlas />
    </Announcer>
  );
}
