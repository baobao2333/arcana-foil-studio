"""Split registered subject artwork into three shallow parallax planes."""
import argparse
from pathlib import Path

import numpy as np
from PIL import Image

from artwork import SIZE


def mask_pixels(path):
    with Image.open(path) as mask:
        if mask.size != SIZE:
            raise ValueError(f"Mask must be 512 x 768: {path}")
        return np.asarray(mask.convert("L")) >= 128


def cut_plate(source, visible, occluded):
    plate = np.zeros_like(source)
    plate[visible] = source[visible]
    occupied = (plate[:,:,3] != 0)
    # Paint up to three pixels under opaque overlaps. At rest these pixels are fully covered.
    for _ in range(3):
        padded = np.pad(plate, ((1,1),(1,1),(0,0)))
        snapshot = occupied.copy()
        for row,col in ((0,1),(1,0),(1,2),(2,1)):
            h,w = occupied.shape
            neighbor = padded[row:row+h,col:col+w]
            fill = occluded & ~occupied & (neighbor[:,:,3] != 0)
            plate[fill] = neighbor[fill]
            occupied |= fill
        if np.array_equal(snapshot,occupied):
            break
    return Image.fromarray(plate)


def split(art, detail_mask, front_mask, output):
    with Image.open(art) as image:
        if image.size != SIZE or "A" not in image.getbands():
            raise ValueError("Subject artwork must be RGBA at 512 x 768")
        source = np.asarray(image.convert("RGBA"))
    alpha = source[:,:,3]
    front = mask_pixels(front_mask) & (alpha != 0)
    detail = mask_pixels(detail_mask) & (alpha != 0) & ~front
    base = (alpha != 0) & ~(front | detail)
    if not all(part.any() for part in (base,detail,front)):
        raise ValueError("Each of the three subject planes must contain visible artwork")
    opaque = alpha == 255
    planes = {"subject-base":cut_plate(source,base,opaque & (front|detail)),
              "subject-detail":cut_plate(source,detail,opaque & front),
              "subject-front":cut_plate(source,front,np.zeros_like(front))}
    output.mkdir(parents=True,exist_ok=True)
    for name,plane in planes.items():
        plane.save(output/(name+".png"))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ("art","detail_mask","front_mask","output"):
        parser.add_argument(name,type=Path)
    args = parser.parse_args()
    split(args.art,args.detail_mask,args.front_mask,args.output)
