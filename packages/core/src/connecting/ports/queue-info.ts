/** How many images wait in the queue (EXT-CONN-5 asks before they are deleted). The queue is a later feature. */
export interface QueueInfo {
  count(): Promise<number>;
}
