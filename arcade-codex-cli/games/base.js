export class BaseGame {
  init(engine) {
    this.engine = engine;
    this.width = engine.width;
    this.height = engine.height;
  }

  update(_dt, _keysDown) {}
  render(_ctx) {}
  onKeyDown(_code) {}
  onKeyUp(_code) {}
  onResize(width, height) {
    this.width = width;
    this.height = height;
  }
  getInstructions() { return ""; }
}

